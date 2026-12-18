import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CalendarCheck,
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
  CheckCircle2,
  ArrowRight,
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
  in_consultation: 'warning',
  completed: 'success',
  cancelled: 'danger',
  no_show: 'danger',
  pending_payment: 'warning',
};

const QUICK_SYMPTOMS = [
  'Fever',
  'Cardiology',
  'Dermatology',
  'Orthopedics',
  'Pediatrics',
  'General Medicine',
];

const ACTIVE_STATUSES = ['confirmed', 'checked_in', 'in_consultation', 'pending_payment'];

export default function PatientBookings() {
  useDocumentTitle('Patient Dashboard');
  const { user } = useAuth();
  const toast = useToast();

  const [bookings, setBookings] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterTab, setFilterTab] = useState('upcoming');
  const [expandedMapId, setExpandedMapId] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [bookingsRes, rxRes] = await Promise.all([
        api.get('/api/bookings/my'),
        api.get('/api/prescriptions/my'),
      ]);
      setBookings(Array.isArray(bookingsRes) ? bookingsRes : []);
      setPrescriptions(Array.isArray(rxRes) ? rxRes : []);
    } catch (err) {
      toast.error(err.message || 'Unable to load your dashboard.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await api.patch(`/api/bookings/${cancelTarget.id}/cancel`);
      toast.info(res.message || 'Booking cancelled.');
      setCancelTarget(null);
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not cancel booking.');
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  const upcomingBookings = useMemo(
    () =>
      bookings
        .filter((b) => ACTIVE_STATUSES.includes(b.status))
        .sort((a, b) =>
          `${a.appointment_date}T${a.slot_start_time}`.localeCompare(
            `${b.appointment_date}T${b.slot_start_time}`
          )
        ),
    [bookings]
  );

  const pastBookings = useMemo(
    () => bookings.filter((b) => !ACTIVE_STATUSES.includes(b.status)),
    [bookings]
  );

  const completedCount = useMemo(
    () => bookings.filter((b) => b.status === 'completed').length,
    [bookings]
  );

  const nextVisit = upcomingBookings[0] || null;
  const visibleBookings = filterTab === 'upcoming' ? upcomingBookings : pastBookings;
  const firstName = (user?.name || 'Patient').split(' ')[0];

  return (
    <div className="cp-portal-page cp-dash-page">
      {/* Warm Greeting Strip */}
      <section className="cp-dash-hero" aria-label="Patient greeting">
        <div className="cp-dash-hero__copy">
          <span className="cp-dash-hero__date">Your CarePulse Health Hub</span>
          <h1>Hello, {firstName}</h1>
          <p>Check your next doctor visit, get pharmacy directions, and download PDF prescriptions.</p>
        </div>
        <div className="cp-dash-hero__actions">
          <Link to="/specialists" className="cp-btn cp-btn--primary cp-btn--sm">
            <Search size={15} aria-hidden="true" />
            <span>Find &amp; Book Doctor</span>
          </Link>
        </div>
      </section>

      {/* 3 Simple Summary Cards */}
      <section className="cp-kpi-grid cp-kpi-grid--3" aria-label="Your health summary">
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Upcoming Visits</span>
            <span className="cp-kpi-icon cp-kpi-icon--blue" aria-hidden="true">
              <CalendarCheck size={17} strokeWidth={1.8} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : upcomingBookings.length}</p>
          <span className="cp-kpi-card__hint">
            {nextVisit ? `Next on ${nextVisit.appointment_date}` : 'No active visits booked'}
          </span>
        </div>

        <Link to="/dashboard/prescriptions" className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Saved Prescriptions</span>
            <span className="cp-kpi-icon cp-kpi-icon--emerald" aria-hidden="true">
              <FileText size={17} strokeWidth={1.8} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : prescriptions.length}</p>
          <span className="cp-kpi-card__hint">PDF prescriptions ready anytime</span>
        </Link>

        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Completed Visits</span>
            <span className="cp-kpi-icon cp-kpi-icon--sky" aria-hidden="true">
              <CheckCircle2 size={17} strokeWidth={1.8} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : completedCount}</p>
          <span className="cp-kpi-card__hint">Total consultations finished</span>
        </div>
      </section>

      {/* Featured Spotlight: Next Upcoming Visit OR Quick Symptom Search */}
      {!isLoading && nextVisit ? (
        <section className="cp-spotlight-card" aria-label="Next upcoming appointment">
          <div className="cp-spotlight-card__head">
            <div className="cp-row-title-line">
              <span className="cp-spotlight-label">Next Appointment</span>
              {nextVisit.token_number && (
                <span className="cp-token-pill">
                  <Ticket size={13} aria-hidden="true" /> Token #{nextVisit.token_number}
                </span>
              )}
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
                {nextVisit.specialization} · {nextVisit.pharmacy_name}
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
                <span>{nextVisit.pharmacy_address}</span>
              </p>
            </div>

            <div className="cp-spotlight-side">
              <div className="cp-spotlight-fee">
                <span>Paid Online</span>
                <strong className="cp-mono" style={{ color: 'var(--store)' }}>
                  ₹{nextVisit.booking_fee_paid}
                </strong>
                <span>Due at Pharmacy</span>
                <strong className="cp-mono">₹{nextVisit.due_at_pharmacy}</strong>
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
                    <span>Directions</span>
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
                {nextVisit.pharmacy_phone && (
                  <a
                    href={`tel:${nextVisit.pharmacy_phone.replace(/\s+/g, '')}`}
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
                label={nextVisit.pharmacy_name}
              />
            </div>
          )}
        </section>
      ) : (
        !isLoading && (
          <section className="cp-quick-book-card" aria-label="Quick specialist search">
            <div>
              <h2>Need to see a doctor?</h2>
              <p>Pick a common symptom or department to compare nearby doctors, fees, and timings.</p>
            </div>
            <div className="cp-symptom-chips">
              {QUICK_SYMPTOMS.map((term) => (
                <Link
                  key={term}
                  to={`/specialists?q=${encodeURIComponent(term)}`}
                  className="cp-symptom-chip"
                >
                  {term}
                </Link>
              ))}
            </div>
          </section>
        )
      )}

      {/* 2-Column Workspace: Bookings List + Latest Prescriptions */}
      <section className="cp-dash-grid" aria-label="Appointments and prescriptions">
        {/* Left: Compact Bookings List with Upcoming/Past Filter */}
        <div className="cp-card cp-dash-panel">
          <div className="cp-card__header">
            <div>
              <h2>My Appointments</h2>
              <p className="cp-panel-sub">All active and previous doctor slot bookings</p>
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
                  : 'No past or cancelled appointments yet.'}
              </p>
              {filterTab === 'upcoming' && (
                <Link to="/specialists" className="cp-btn cp-btn--primary cp-btn--sm">
                  Browse Specialists
                </Link>
              )}
            </div>
          ) : (
            <ul className="cp-clean-list">
              {visibleBookings.map((b) => {
                const showMap = expandedMapId === b.id && nextVisit?.id !== b.id;
                return (
                  <li key={b.id} className="cp-clean-list__row cp-clean-list__row--stackable">
                    <div className="cp-clean-list__row-top">
                      <div className="cp-clean-list__main">
                        <div className="cp-row-title-line">
                          {b.token_number && (
                            <span className="cp-token-mini">#{b.token_number}</span>
                          )}
                          <strong>Dr. {b.doctor_name}</strong>
                          <span className={`cp-badge cp-badge--${STATUS_TONE[b.status] || 'info'}`}>
                            {b.status.replace('_', ' ')}
                          </span>
                        </div>
                        <span>
                          {b.specialization} · {b.pharmacy_name}
                        </span>
                        <small className="cp-mono">
                          <Calendar size={11} aria-hidden="true" /> {b.appointment_date} ·{' '}
                          {b.slot_label} · Paid ₹{b.booking_fee_paid} / Due ₹{b.due_at_pharmacy}
                        </small>
                      </div>

                      <div className="cp-clean-list__actions">
                        {b.directions_url && b.status !== 'cancelled' && (
                          <a
                            href={b.directions_url}
                            target="_blank"
                            rel="noreferrer"
                            className="cp-btn cp-btn--secondary cp-btn--sm"
                            title="Google Maps Directions"
                          >
                            <Navigation size={14} aria-hidden="true" />
                            <span>Directions</span>
                          </a>
                        )}
                        {b.rx_number && (
                          <Link
                            to="/dashboard/prescriptions"
                            className="cp-btn cp-btn--store cp-btn--sm"
                          >
                            <FileText size={14} aria-hidden="true" />
                            <span>PDF Rx</span>
                          </Link>
                        )}
                        {['confirmed', 'pending_payment'].includes(b.status) && (
                          <button
                            type="button"
                            className="cp-icon-btn cp-icon-btn--danger"
                            onClick={() => setCancelTarget(b)}
                            aria-label={`Cancel booking ${b.booking_code}`}
                            title="Cancel booking"
                          >
                            <XCircle size={16} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {showMap && b.latitude && b.longitude && (
                      <div style={{ marginTop: '10px' }}>
                        <LocationMapPicker
                          latitude={b.latitude}
                          longitude={b.longitude}
                          editable={false}
                          height="180px"
                          label={b.pharmacy_name}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right: Recent Prescriptions (1-click PDF download) */}
        <div className="cp-card cp-dash-panel">
          <div className="cp-card__header">
            <div>
              <h2>Recent Prescriptions</h2>
              <p className="cp-panel-sub">Download pharmacy-branded PDFs</p>
            </div>
            <Link to="/dashboard/prescriptions" className="cp-link-btn">
              <span>View all</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {isLoading ? (
            <p className="cp-muted">Loading prescriptions…</p>
          ) : prescriptions.length > 0 ? (
            <ul className="cp-clean-list">
              {prescriptions.slice(0, 4).map((rx) => {
                const doc = rx.doctor_snapshot || {};
                const pharmacy = rx.pharmacy_snapshot || {};
                return (
                  <li key={rx.id} className="cp-clean-list__row">
                    <div className="cp-clean-list__main">
                      <strong>Dr. {doc.name || 'Specialist'}</strong>
                      <span>{rx.diagnosis || 'Consultation Prescription'}</span>
                      <small className="cp-mono">
                        {pharmacy.store_name || 'Partner Pharmacy'} · {rx.rx_number}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="cp-btn cp-btn--secondary cp-btn--sm"
                      onClick={() => downloadPrescriptionPdf(rx)}
                      aria-label={`Download PDF ${rx.rx_number}`}
                    >
                      <FileDown size={14} aria-hidden="true" />
                      <span>PDF</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="cp-dash-empty">
              <FileText size={26} aria-hidden="true" />
              <p>No prescriptions yet.</p>
              <span>Digital PDFs issued after your visits will appear right here.</span>
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel Appointment"
        message={
          cancelTarget
            ? `Cancel your booking (${cancelTarget.booking_code}) with Dr. ${cancelTarget.doctor_name} at ${cancelTarget.pharmacy_name}?`
            : ''
        }
        confirmLabel="Yes, Cancel Booking"
        isBusy={cancelling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
