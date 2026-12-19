import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  RefreshCw,
  MapPin,
  Stethoscope,
  CalendarCheck,
  FileText,
  IndianRupee,
  Plus,
  ArrowRight,
  CheckCircle2,
  UserCheck,
  Clock,
  Ticket,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const STATUS_TONE = {
  confirmed: 'info',
  checked_in: 'warning',
  in_consultation: 'warning',
  completed: 'success',
  cancelled: 'danger',
  no_show: 'danger',
  pending_payment: 'warning',
};

const formatTime12h = (hhmm) => {
  if (!hhmm) return '';
  const [hStr, mStr] = String(hhmm).split(':');
  const h = Number(hStr);
  if (Number.isNaN(h)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${h12}:${mStr || '00'} ${suffix}`;
};

export default function PharmacyDashboard() {
  useDocumentTitle('Pharmacy Dashboard');
  const toast = useToast();

  const [data, setData] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [meRes, bookingsRes, doctorsRes] = await Promise.all([
        api.get('/api/pharmacy/me'),
        api.get('/api/pharmacy/bookings'),
        api.get('/api/pharmacy/doctors'),
      ]);
      setData(meRes);
      setBookings(Array.isArray(bookingsRes) ? bookingsRes : []);
      setDoctors(Array.isArray(doctorsRes) ? doctorsRes : []);
    } catch (err) {
      setError(err.message || 'Unable to load pharmacy dashboard.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickCheckIn = async (bookingId) => {
    setUpdatingId(bookingId);
    try {
      await api.patch(`/api/pharmacy/bookings/${bookingId}/status`, { status: 'checked_in' });
      toast.success('Patient checked in.');
      await loadDashboard();
    } catch (err) {
      toast.error(err.message || 'Unable to check in patient.');
    } finally {
      setUpdatingId(null);
    }
  };

  const pharmacy = data?.pharmacy;
  const stats = data?.stats || {
    doctors: 0,
    todayBookings: 0,
    upcomingBookings: 0,
    prescriptions: 0,
    revenue: 0,
  };

  const hasGps = Boolean(pharmacy?.latitude && pharmacy?.longitude);
  const activeDoctors = doctors.filter((d) => d.is_active !== false);
  const upcomingQueue = bookings
    .filter((b) => ['confirmed', 'checked_in', 'in_consultation'].includes(b.status))
    .slice(0, 6);

  const kpis = [
    {
      label: "Today's Patients",
      value: stats.todayBookings,
      hint: `${stats.upcomingBookings} upcoming in queue`,
      to: '/pharmacy/bookings',
      icon: CalendarCheck,
      tone: 'blue',
    },
    {
      label: 'Visiting Doctors',
      value: stats.doctors,
      hint: 'Active chamber schedules',
      to: '/pharmacy/doctors',
      icon: Stethoscope,
      tone: 'sky',
    },
    {
      label: 'PDF Prescriptions',
      value: stats.prescriptions,
      hint: 'Issued from your desk',
      to: '/pharmacy/prescriptions',
      icon: FileText,
      tone: 'emerald',
    },
    {
      label: 'Online Fees Paid',
      value: `₹${Number(stats.revenue || 0).toLocaleString('en-IN')}`,
      hint: 'Paid online by patients',
      to: '/pharmacy/bookings',
      icon: IndianRupee,
      tone: 'indigo',
    },
  ];

  return (
    <div className="cp-portal-page cp-dash-page">
      {/* Pharmacy Greeting & Readiness Banner */}
      <section className="cp-dash-hero cp-dash-hero--store" aria-label="Pharmacy overview">
        <div className="cp-dash-hero__copy">
          <div className="cp-dash-pills">
            <span className={`cp-status-chip ${hasGps ? 'cp-status-chip--ok' : 'cp-status-chip--warn'}`}>
              <MapPin size={12} aria-hidden="true" />
              <span>{hasGps ? 'GPS Pinned' : 'Pin GPS Needed'}</span>
            </span>
            <Link to="/pharmacy/location" className="cp-status-chip cp-status-chip--neutral">
              <FileText size={12} aria-hidden="true" />
              <span>{pharmacy?.rx_tagline ? 'Custom Rx Pad Ready' : 'Customize Rx Pad'}</span>
            </Link>
          </div>
          <h1>{pharmacy?.store_name?.trim() || 'Set Up Your Pharmacy'}</h1>
          <p>
            {pharmacy?.address
              ? `${pharmacy.address}${pharmacy.city ? `, ${pharmacy.city}` : ''}`
              : 'Add your address and GPS location so nearby patients can find and book your doctors.'}
          </p>
        </div>

        <div className="cp-dash-hero__actions">
          <Link to="/pharmacy/doctors" className="cp-btn cp-btn--primary cp-btn--sm">
            <Plus size={15} aria-hidden="true" />
            <span>Add Doctor</span>
          </Link>
          <Link to="/pharmacy/prescriptions" className="cp-btn cp-btn--store cp-btn--sm">
            <FileText size={15} aria-hidden="true" />
            <span>Write PDF Rx</span>
          </Link>
          <button
            type="button"
            className="cp-icon-btn"
            onClick={loadDashboard}
            disabled={isLoading}
            aria-label="Refresh dashboard"
            title="Refresh"
          >
            <RefreshCw size={16} className={isLoading ? 'cp-spin' : ''} aria-hidden="true" />
          </button>
        </div>
      </section>

      {error && (
        <div role="alert" className="cp-alert cp-alert--error">
          {error}
        </div>
      )}

      {/* Only show compact setup prompt if GPS or doctors are missing */}
      {!isLoading && (!hasGps || activeDoctors.length === 0) && (
        <div className="cp-setup-bar" role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <div className="cp-setup-bar__text">
            <strong>Quick setup:</strong>{' '}
            {!hasGps
              ? 'Pin your pharmacy on the map so patients see distance & directions.'
              : 'Add your first visiting doctor with weekdays and time slots.'}
          </div>
          <Link
            to={!hasGps ? '/pharmacy/location' : '/pharmacy/doctors'}
            className="cp-btn cp-btn--primary cp-btn--sm"
          >
            {!hasGps ? 'Pin Location' : 'Add First Doctor'}
          </Link>
        </div>
      )}

      {/* 4 Clean KPI Cards */}
      <section className="cp-kpi-grid cp-kpi-grid--4" aria-label="Pharmacy metrics">
        {kpis.map(({ label, value, hint, to, icon: Icon, tone }) => (
          <Link key={label} to={to} className="cp-kpi-card">
            <div className="cp-kpi-card__top">
              <span className="cp-kpi-card__label">{label}</span>
              <span className={`cp-kpi-icon cp-kpi-icon--${tone}`} aria-hidden="true">
                <Icon size={17} strokeWidth={1.8} />
              </span>
            </div>
            <p className="cp-kpi-card__value">{isLoading ? '—' : value}</p>
            <span className="cp-kpi-card__hint">{hint}</span>
          </Link>
        ))}
      </section>

      {/* Live 2-Column Operations Workspace */}
      <section className="cp-dash-grid" aria-label="Patient queue and visiting doctors">
        {/* Left: Live Incoming Patient Queue */}
        <div className="cp-card cp-dash-panel">
          <div className="cp-card__header">
            <div>
              <h2>Upcoming Patient Queue</h2>
              <p className="cp-panel-sub">Confirmed patient slots ready for check-in or prescription</p>
            </div>
            <Link to="/pharmacy/bookings" className="cp-link-btn">
              <span>All bookings</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {isLoading ? (
            <p className="cp-muted">Loading queue…</p>
          ) : upcomingQueue.length > 0 ? (
            <ul className="cp-clean-list">
              {upcomingQueue.map((b) => (
                <li key={b.id} className="cp-clean-list__row">
                  <div className="cp-clean-list__main">
                    <div className="cp-row-title-line">
                      {b.token_number && (
                        <span className="cp-token-mini">
                          <Ticket size={11} aria-hidden="true" />#{b.token_number}
                        </span>
                      )}
                      <strong>{b.patient_name}</strong>
                      <span className={`cp-badge cp-badge--${STATUS_TONE[b.status] || 'info'}`}>
                        {b.status.replace('_', ' ')}
                      </span>
                    </div>
                    <span>Dr. {b.doctor_name}</span>
                    <small className="cp-mono">
                      <Clock size={11} aria-hidden="true" /> {b.appointment_date} ·{' '}
                      {formatTime12h(b.slot_start_time)} · Due ₹{b.due_at_pharmacy}
                    </small>
                  </div>

                  <div className="cp-clean-list__actions">
                    {b.status === 'confirmed' && (
                      <button
                        type="button"
                        className="cp-btn cp-btn--secondary cp-btn--sm"
                        disabled={updatingId === b.id}
                        onClick={() => handleQuickCheckIn(b.id)}
                      >
                        <UserCheck size={14} aria-hidden="true" />
                        <span>{updatingId === b.id ? '…' : 'Check In'}</span>
                      </button>
                    )}
                    <Link
                      to={`/pharmacy/prescriptions?appointmentId=${b.id}`}
                      className="cp-btn cp-btn--store cp-btn--sm"
                    >
                      <FileText size={14} aria-hidden="true" />
                      <span>{b.rx_number ? 'View Rx' : 'Rx'}</span>
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="cp-dash-empty">
              <CalendarCheck size={26} aria-hidden="true" />
              <p>No upcoming patients in the queue right now.</p>
              <span>When patients book a slot online, their token and time appear here automatically.</span>
            </div>
          )}
        </div>

        {/* Right: Active Visiting Doctors */}
        <div className="cp-card cp-dash-panel">
          <div className="cp-card__header">
            <div>
              <h2>Visiting Doctors</h2>
              <p className="cp-panel-sub">Active schedules published to patients</p>
            </div>
            <Link to="/pharmacy/doctors" className="cp-link-btn">
              <span>Manage</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {isLoading ? (
            <p className="cp-muted">Loading doctors…</p>
          ) : activeDoctors.length > 0 ? (
            <ul className="cp-clean-list">
              {activeDoctors.slice(0, 5).map((doc) => (
                <li key={doc.schedule_id} className="cp-clean-list__row">
                  <div className="cp-clean-list__main">
                    <strong>Dr. {doc.name}</strong>
                    <span>{doc.specialization}</span>
                    <small className="cp-mono">
                      {doc.available_days} · {formatTime12h(doc.start_time)} –{' '}
                      {formatTime12h(doc.end_time)}
                    </small>
                  </div>
                  <div className="cp-clean-list__end">
                    <span className="cp-mono cp-clean-list__amount">₹{doc.consultation_fee}</span>
                    <small className="cp-muted">Book ₹{doc.booking_fee}</small>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="cp-dash-empty">
              <Stethoscope size={26} aria-hidden="true" />
              <p>No visiting doctors added yet.</p>
              <Link to="/pharmacy/doctors" className="cp-btn cp-btn--primary cp-btn--sm">
                <Plus size={14} aria-hidden="true" />
                <span>Add Doctor</span>
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
