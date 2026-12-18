import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  RefreshCw,
  Store,
  Stethoscope,
  CalendarCheck,
  IndianRupee,
  UserPlus,
  Users,
  Link2,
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
  in_consultation: 'warning',
  completed: 'success',
  cancelled: 'danger',
  no_show: 'danger',
  pending_payment: 'warning',
};

const formatToday = () =>
  new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

export default function AdminDashboard() {
  useDocumentTitle('Super Admin Overview');
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await api.get('/api/super-admin/overview');
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load platform overview.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const counts = data?.counts || {
    doctors: 0,
    patients: 0,
    stores: 0,
    pending_stores: 0,
    assignments: 0,
    appointments: 0,
    prescriptions: 0,
    total_revenue: 0,
    open_inquiries: 0,
  };

  const kpis = [
    {
      label: 'Partner Pharmacies',
      value: counts.stores,
      hint:
        counts.pending_stores > 0
          ? `${counts.pending_stores} pending approval`
          : 'All pharmacies approved',
      to: '/admin/stores',
      icon: Store,
      tone: 'blue',
    },
    {
      label: 'Visiting Doctors',
      value: counts.doctors,
      hint: `${counts.assignments || 0} active chamber schedules`,
      to: '/admin/doctors',
      icon: Stethoscope,
      tone: 'sky',
    },
    {
      label: 'Slot Bookings',
      value: counts.appointments,
      hint: `${counts.prescriptions} PDF prescriptions issued`,
      to: '/admin/bookings',
      icon: CalendarCheck,
      tone: 'emerald',
    },
    {
      label: 'Booking Revenue',
      value: `₹${Number(counts.total_revenue || 0).toLocaleString('en-IN')}`,
      hint: `${counts.patients} registered patients`,
      to: '/admin/bookings',
      icon: IndianRupee,
      tone: 'indigo',
    },
  ];

  const firstName = (user?.name || 'Admin').split(' ')[0];

  return (
    <div className="cp-portal-page cp-dash-page">
      {/* Clean Welcome Strip */}
      <section className="cp-dash-hero" aria-label="Platform summary">
        <div className="cp-dash-hero__copy">
          <span className="cp-dash-hero__date">{formatToday()}</span>
          <h1>Welcome back, {firstName}</h1>
          <p>Here is a live snapshot of your pharmacies, visiting doctors, and patient bookings.</p>
          {(counts.pending_stores > 0 || counts.open_inquiries > 0) && (
            <div className="cp-dash-alerts">
              {counts.pending_stores > 0 && (
                <Link to="/admin/stores" className="cp-dash-alert-chip">
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{counts.pending_stores} pharmacy awaiting approval</span>
                </Link>
              )}
              {counts.open_inquiries > 0 && (
                <Link to="/admin/bookings" className="cp-dash-alert-chip">
                  <AlertCircle size={14} aria-hidden="true" />
                  <span>{counts.open_inquiries} open inquiry</span>
                </Link>
              )}
            </div>
          )}
        </div>

        <div className="cp-dash-hero__actions">
          <Link to="/admin/stores" className="cp-btn cp-btn--primary cp-btn--sm">
            <Store size={15} aria-hidden="true" />
            <span>Manage Pharmacies</span>
          </Link>
          <Link to="/admin/users" className="cp-btn cp-btn--secondary cp-btn--sm">
            <UserPlus size={15} aria-hidden="true" />
            <span>Add User</span>
          </Link>
          <button
            type="button"
            className="cp-icon-btn"
            onClick={fetchStats}
            disabled={isLoading}
            aria-label="Refresh overview"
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

      {/* 4 Focused KPI Cards */}
      <section className="cp-kpi-grid cp-kpi-grid--4" aria-label="Key platform metrics">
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

      {/* Focused 2-Column Workspace */}
      <section className="cp-dash-grid" aria-label="Recent activity and shortcuts">
        {/* Left: Latest Bookings */}
        <div className="cp-card cp-dash-panel">
          <div className="cp-card__header">
            <div>
              <h2>Latest Bookings</h2>
              <p className="cp-panel-sub">Most recent patient slots across all partner pharmacies</p>
            </div>
            <Link to="/admin/bookings" className="cp-link-btn">
              <span>View all</span>
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>

          {isLoading ? (
            <p className="cp-muted">Loading recent bookings…</p>
          ) : data?.recentBookings?.length > 0 ? (
            <ul className="cp-clean-list">
              {data.recentBookings.slice(0, 6).map((b) => (
                <li key={b.id} className="cp-clean-list__row">
                  <div className="cp-clean-list__main">
                    <strong>{b.patient_name}</strong>
                    <span>
                      Dr. {b.doctor_name} · {b.pharmacy_name}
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
              <p>No patient bookings recorded yet.</p>
              <span>Confirmed bookings will appear here automatically in real time.</span>
            </div>
          )}
        </div>

        {/* Right: Quick Shortcuts + Recent Doctors */}
        <div className="cp-dash-side-stack">
          <div className="cp-card cp-dash-panel">
            <div className="cp-card__header">
              <h2>Quick Actions</h2>
            </div>
            <div className="cp-shortcut-grid">
              <Link to="/admin/stores" className="cp-shortcut-tile">
                <Store size={17} aria-hidden="true" />
                <span>Pharmacies</span>
              </Link>
              <Link to="/admin/doctors" className="cp-shortcut-tile">
                <Stethoscope size={17} aria-hidden="true" />
                <span>Doctors</span>
              </Link>
              <Link to="/admin/link-doctor" className="cp-shortcut-tile">
                <Link2 size={17} aria-hidden="true" />
                <span>Link Schedule</span>
              </Link>
              <Link to="/admin/patients" className="cp-shortcut-tile">
                <Users size={17} aria-hidden="true" />
                <span>Patients ({counts.patients})</span>
              </Link>
            </div>
          </div>

          <div className="cp-card cp-dash-panel">
            <div className="cp-card__header">
              <h2>Recently Added Doctors</h2>
              <Link to="/admin/doctors" className="cp-link-btn">
                <span>All</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </div>

            {isLoading ? (
              <p className="cp-muted">Loading…</p>
            ) : data?.recentDoctors?.length > 0 ? (
              <ul className="cp-clean-list">
                {data.recentDoctors.slice(0, 4).map((doc) => (
                  <li key={doc.id} className="cp-clean-list__row cp-clean-list__row--compact">
                    <div className="cp-clean-list__main">
                      <strong>Dr. {doc.name}</strong>
                    </div>
                    <span className="cp-badge cp-badge--info">{doc.specialization}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="cp-muted" style={{ margin: 0 }}>
                No doctors added yet.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
