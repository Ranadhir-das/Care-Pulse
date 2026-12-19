import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  RefreshCw,
  Building2,
  Stethoscope,
  CalendarCheck,
  IndianRupee,
  Plus,
  Users,
  AlertCircle,
  ArrowRight,
  Clock,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const STATUS_TONE = {
  confirmed: 'info',
  checked_in: 'warning',
  completed: 'success',
  cancelled: 'danger',
  no_show: 'danger',
};

export default function AdminDashboard() {
  useDocumentTitle('Admin Dashboard');
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await api.get('/api/admin/overview');
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load platform overview.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const c = data?.counts || {
    clinics: 0,
    pending_clinics: 0,
    doctors: 0,
    patients: 0,
    appointments: 0,
    prescriptions: 0,
    follow_ups: 0,
    revenue: 0,
    open_inquiries: 0,
  };

  const kpis = [
    {
      label: 'Clinics & Pharmacies',
      value: c.clinics,
      hint: c.pending_clinics > 0 ? `${c.pending_clinics} pending review` : 'All clinics active',
      to: '/admin/clinics',
      icon: Building2,
      tone: 'blue',
    },
    {
      label: 'Visiting Doctors',
      value: c.doctors,
      hint: 'Published chamber schedules',
      to: '/admin/doctors',
      icon: Stethoscope,
      tone: 'sky',
    },
    {
      label: 'Total Bookings',
      value: c.appointments,
      hint: `${c.prescriptions} PDF Rx · ${c.follow_ups} active follow-ups`,
      to: '/admin/bookings',
      icon: CalendarCheck,
      tone: 'emerald',
    },
    {
      label: 'Booking Revenue',
      value: `₹${Number(c.revenue || 0).toLocaleString('en-IN')}`,
      hint: `${c.patients} registered patients`,
      to: '/admin/bookings',
      icon: IndianRupee,
      tone: 'indigo',
    },
  ];

  const firstName = (user?.name || 'Admin').split(' ')[0];

  return (
    <div className="cp-portal-page cp-dash-page">
      <section className="cp-dash-hero" aria-label="Admin welcome">
        <div className="cp-dash-hero__copy">
          <span className="cp-dash-hero__date">
            {new Date().toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            })}
          </span>
          <h1>Welcome back, {firstName}</h1>
          <p>Centralized overview of every clinic, visiting doctor, patient booking, and notification.</p>
          {(c.pending_clinics > 0 || c.open_inquiries > 0) && (
            <div className="cp-dash-alerts">
              {c.pending_clinics > 0 && (
                <Link to="/admin/clinics" className="cp-dash-alert-chip">
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{c.pending_clinics} clinic awaiting approval</span>
                </Link>
              )}
              {c.open_inquiries > 0 && (
                <Link to="/admin/bookings" className="cp-dash-alert-chip">
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{c.open_inquiries} open inquiry</span>
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="cp-dash-hero__actions">
          <Link to="/admin/clinics?add=1" className="cp-btn cp-btn--primary cp-btn--sm">
            <Plus size={15} aria-hidden="true" />
            <span>Add Clinic / Pharmacy</span>
          </Link>
          <Link to="/admin/doctors" className="cp-btn cp-btn--secondary cp-btn--sm">
            <Stethoscope size={15} aria-hidden="true" />
            <span>All Doctors</span>
          </Link>
          <button
            type="button"
            className="cp-icon-btn"
            onClick={loadOverview}
            disabled={isLoading}
            aria-label="Refresh overview"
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

      <section className="cp-kpi-grid cp-kpi-grid--4" aria-label="Platform key metrics">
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

      <section className="cp-dash-grid" aria-label="Latest platform activity">
        <div className="cp-card cp-dash-panel">
          <div className="cp-card__header">
            <div>
              <h2>Live Bookings Feed</h2>
              <p className="cp-panel-sub">Real-time bookings across all clinics and pharmacies</p>
            </div>
            <Link to="/admin/bookings" className="cp-link-btn">
              <span>Full ledger</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {isLoading ? (
            <p className="cp-muted">Loading bookings…</p>
          ) : data?.recentBookings?.length > 0 ? (
            <ul className="cp-clean-list">
              {data.recentBookings.map((b) => (
                <li key={b.id} className="cp-clean-list__row">
                  <div className="cp-clean-list__main">
                    <div className="cp-row-title-line">
                      <span className="cp-token-mini">#{b.token_number}</span>
                      <strong>{b.patient_name}</strong>
                    </div>
                    <span>
                      Dr. {b.doctor_name} ({b.room_label}) · {b.clinic_name}
                    </span>
                    <small className="cp-mono">
                      <Clock size={11} aria-hidden="true" /> {b.appointment_date} · {b.slot_start_time}
                    </small>
                  </div>
                  <div className="cp-clean-list__end">
                    <span className="cp-mono cp-clean-list__amount">₹{b.booking_fee_paid}</span>
                    <span className={`cp-badge cp-badge--${STATUS_TONE[b.status] || 'info'}`}>
                      {b.status.replace('_', ' ')}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="cp-dash-empty">
              <CalendarCheck size={26} aria-hidden="true" />
              <p>No bookings yet.</p>
              <span>New patient slot bookings appear here and trigger your notification bell.</span>
            </div>
          )}
        </div>

        <div className="cp-dash-side-stack">
          <div className="cp-card cp-dash-panel">
            <div className="cp-card__header">
              <h2>Quick Shortcuts</h2>
            </div>
            <div className="cp-shortcut-grid">
              <Link to="/admin/clinics?add=1" className="cp-shortcut-tile">
                <Building2 size={17} aria-hidden="true" />
                <span>Add Clinic</span>
              </Link>
              <Link to="/admin/doctors?add=1" className="cp-shortcut-tile">
                <Stethoscope size={17} aria-hidden="true" />
                <span>Add Doctor</span>
              </Link>
              <Link to="/admin/bookings" className="cp-shortcut-tile">
                <CalendarCheck size={17} aria-hidden="true" />
                <span>Bookings</span>
              </Link>
              <Link to="/admin/users" className="cp-shortcut-tile">
                <Users size={17} aria-hidden="true" />
                <span>Users ({c.patients})</span>
              </Link>
            </div>
          </div>

          <div className="cp-card cp-dash-panel">
            <div className="cp-card__header">
              <h2>Active Clinics &amp; Pharmacies</h2>
              <Link to="/admin/clinics" className="cp-link-btn">
                <span>Manage</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>
            {data?.recentClinics?.length > 0 ? (
              <ul className="cp-clean-list">
                {data.recentClinics.map((cl) => (
                  <li key={cl.id} className="cp-clean-list__row cp-clean-list__row--compact">
                    <div className="cp-clean-list__main">
                      <strong>{cl.name}</strong>
                      <small>{cl.city || '—'}</small>
                    </div>
                    <span className="cp-badge cp-badge--info cp-mono">
                      {cl.doctor_count} {cl.doctor_count === 1 ? 'doctor' : 'doctors'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="cp-muted" style={{ margin: 0 }}>No clinics added yet.</p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
