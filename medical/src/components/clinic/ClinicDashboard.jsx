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
  UserCheck,
  Clock,
  Ticket,
  CalendarClock,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const STATUS_TONE = {
  confirmed: 'info',
  checked_in: 'warning',
  completed: 'success',
  cancelled: 'danger',
  no_show: 'danger',
};

export default function ClinicDashboard() {
  useDocumentTitle('Clinic Dashboard');
  const toast = useToast();

  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await api.get('/api/clinic/dashboard');
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load clinic dashboard.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleCheckIn = async (id) => {
    setUpdatingId(id);
    try {
      await api.patch(`/api/clinic/bookings/${id}/status`, { status: 'checked_in' });
      toast.success('Patient checked in.');
      await loadDashboard();
    } catch (err) {
      toast.error(err.message || 'Failed to check in.');
    } finally {
      setUpdatingId(null);
    }
  };

  const clinic = data?.clinic;
  const stats = data?.stats || {
    doctors: 0,
    todayBookings: 0,
    upcomingBookings: 0,
    prescriptions: 0,
    upcomingFollowUps: 0,
    revenue: 0,
  };
  const queue = data?.queue || [];
  const doctors = data?.doctors || [];
  const hasGps = Boolean(clinic?.latitude && clinic?.longitude);

  const kpis = [
    {
      label: "Today's Patients",
      value: stats.todayBookings,
      hint: `${stats.upcomingBookings} upcoming in queue`,
      to: '/clinic/bookings',
      icon: CalendarCheck,
      tone: 'blue',
    },
    {
      label: 'Active Doctors',
      value: stats.doctors,
      hint: 'Simultaneous chambers supported',
      to: '/clinic/doctors',
      icon: Stethoscope,
      tone: 'sky',
    },
    {
      label: 'PDF Rx & Follow-Ups',
      value: stats.prescriptions,
      hint: `${stats.upcomingFollowUps} active follow-up reminders`,
      to: '/clinic/prescriptions',
      icon: FileText,
      tone: 'emerald',
    },
    {
      label: 'Online Booking Fees',
      value: `₹${Number(stats.revenue || 0).toLocaleString('en-IN')}`,
      hint: 'Collected online via CarePulse',
      to: '/clinic/bookings',
      icon: IndianRupee,
      tone: 'indigo',
    },
  ];

  return (
    <div className="cp-portal-page cp-dash-page">
      <section className="cp-dash-hero cp-dash-hero--store" aria-label="Clinic summary">
        <div className="cp-dash-hero__copy">
          <div className="cp-dash-pills">
            <span className={`cp-status-chip ${hasGps ? 'cp-status-chip--ok' : 'cp-status-chip--warn'}`}>
              <MapPin size={12} aria-hidden="true" />
              <span>{hasGps ? 'GPS Pinned' : 'Pin GPS Needed'}</span>
            </span>
            <Link to="/clinic/settings" className="cp-status-chip cp-status-chip--neutral">
              <FileText size={12} aria-hidden="true" />
              <span>Custom Rx Letterhead</span>
            </Link>
          </div>
          <h1>{clinic?.name || 'Clinic Dashboard'}</h1>
          <p>
            {clinic?.address}
            {clinic?.city ? `, ${clinic.city}` : ''}
          </p>
        </div>

        <div className="cp-dash-hero__actions">
          <Link to="/clinic/doctors?add=1" className="cp-btn cp-btn--primary cp-btn--sm">
            <Plus size={15} aria-hidden="true" />
            <span>Add Doctor</span>
          </Link>
          <Link to="/clinic/prescriptions" className="cp-btn cp-btn--store cp-btn--sm">
            <FileText size={15} aria-hidden="true" />
            <span>Write PDF Rx</span>
          </Link>
          <button
            type="button"
            className="cp-icon-btn"
            onClick={loadDashboard}
            disabled={isLoading}
            aria-label="Refresh dashboard"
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

      <section className="cp-kpi-grid cp-kpi-grid--4" aria-label="Clinic metrics">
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

      <section className="cp-dash-grid" aria-label="Live queue and chambers">
        <div className="cp-card cp-dash-panel">
          <div className="cp-card__header">
            <div>
              <h2>Patient Queue</h2>
              <p className="cp-panel-sub">Check patients in, issue PDF Rx, or schedule follow-ups</p>
            </div>
            <Link to="/clinic/bookings" className="cp-link-btn">
              <span>Full queue</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {isLoading ? (
            <p className="cp-muted">Loading patient queue…</p>
          ) : queue.length > 0 ? (
            <ul className="cp-clean-list">
              {queue.map((b) => (
                <li key={b.id} className="cp-clean-list__row">
                  <div className="cp-clean-list__main">
                    <div className="cp-row-title-line">
                      <span className="cp-token-mini">
                        <Ticket size={11} aria-hidden="true" />#{b.token_number}
                      </span>
                      <strong>{b.patient_name}</strong>
                      <span className={`cp-badge cp-badge--${STATUS_TONE[b.status] || 'info'}`}>
                        {b.status.replace('_', ' ')}
                      </span>
                    </div>
                    <span>
                      Dr. {b.doctor_name} <span className="cp-room-tag">{b.room_label}</span>
                    </span>
                    <small className="cp-mono">
                      <Clock size={11} aria-hidden="true" /> {b.appointment_date} · {b.slot_label}
                      {b.follow_up_date && (
                        <>
                          {' · '}
                          <CalendarClock size={11} aria-hidden="true" /> Follow-up {b.follow_up_date}
                        </>
                      )}
                    </small>
                  </div>

                  <div className="cp-clean-list__actions">
                    {b.status === 'confirmed' && (
                      <button
                        type="button"
                        className="cp-btn cp-btn--secondary cp-btn--sm"
                        disabled={updatingId === b.id}
                        onClick={() => handleCheckIn(b.id)}
                      >
                        <UserCheck size={14} aria-hidden="true" />
                        <span>Check In</span>
                      </button>
                    )}
                    <Link
                      to={`/clinic/prescriptions?appointmentId=${b.id}`}
                      className="cp-btn cp-btn--store cp-btn--sm"
                    >
                      <FileText size={14} aria-hidden="true" />
                      <span>{b.rx_number ? 'Rx / WA' : 'PDF Rx'}</span>
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="cp-dash-empty">
              <CalendarCheck size={26} aria-hidden="true" />
              <p>No patient bookings in the queue right now.</p>
              <span>New bookings appear here automatically with live notification alerts.</span>
            </div>
          )}
        </div>

        <div className="cp-card cp-dash-panel">
          <div className="cp-card__header">
            <div>
              <h2>Doctors &amp; Chambers</h2>
              <p className="cp-panel-sub">Active doctors consulting at your clinic</p>
            </div>
            <Link to="/clinic/doctors" className="cp-link-btn">
              <span>Manage</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {doctors.length > 0 ? (
            <ul className="cp-clean-list">
              {doctors.map((doc) => (
                <li key={doc.id} className="cp-clean-list__row">
                  <div className="cp-clean-list__main">
                    <div className="cp-row-title-line">
                      <strong>Dr. {doc.name}</strong>
                      <span className="cp-room-tag">{doc.room_label}</span>
                    </div>
                    <span>{doc.specialization}</span>
                    <small className="cp-mono">
                      {doc.available_days} · {doc.time_range}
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
              <p>No doctors added yet.</p>
              <Link to="/clinic/doctors" className="cp-btn cp-btn--primary cp-btn--sm">
                Add First Doctor
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
