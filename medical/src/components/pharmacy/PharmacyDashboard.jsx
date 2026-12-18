import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, MapPin, Stethoscope, CalendarCheck, FileText, ArrowRight } from 'lucide-react';
import { api } from '../../api/client';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function PharmacyDashboard() {
  useDocumentTitle('Pharmacy Dashboard');
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await api.get('/api/pharmacy/me');
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load pharmacy overview.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const pharmacy = data?.pharmacy;
  const stats = data?.stats || {
    doctors: 0,
    todayBookings: 0,
    upcomingBookings: 0,
    prescriptions: 0,
    revenue: 0,
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Pharmacy <span className="cp-accent-store">Dashboard</span>
          </h1>
          <p className="cp-page-subtitle">
            Manage visiting doctors, slot schedules, live patient bookings, and branded PDF prescriptions.
          </p>
        </div>
        <button
          type="button"
          className="cp-btn cp-btn--secondary cp-btn--sm"
          onClick={loadDashboard}
          disabled={isLoading}
        >
          <RefreshCw size={15} aria-hidden="true" />
          <span>{isLoading ? 'Refreshing…' : 'Refresh'}</span>
        </button>
      </header>

      {error && (
        <div role="alert" className="cp-alert cp-alert--error">
          {error}
        </div>
      )}

      {!isLoading && (!pharmacy || !pharmacy.latitude || !pharmacy.longitude) && (
        <div className="cp-alert cp-alert--info" role="status">
          <MapPin size={18} aria-hidden="true" />
          <span style={{ flex: 1 }}>
            {!pharmacy
              ? 'Set up your pharmacy location and prescription letterhead first so patients can find your doctors.'
              : 'Pin your exact pharmacy location on the map so patients can compare distance and open directions.'}
          </span>
          <Link to="/pharmacy/location" className="cp-btn cp-btn--primary cp-btn--sm">
            Set Location &amp; Format
          </Link>
        </div>
      )}

      <section className="cp-stats-grid" aria-label="Pharmacy metrics">
        <Link to="/pharmacy/doctors" className="cp-stat-card">
          <p className="cp-stat-card__label">Active visiting doctors</p>
          <p className="cp-stat-card__value">{isLoading ? '—' : stats.doctors}</p>
        </Link>
        <Link to="/pharmacy/bookings" className="cp-stat-card">
          <p className="cp-stat-card__label">Today&apos;s bookings</p>
          <p className="cp-stat-card__value">{isLoading ? '—' : stats.todayBookings}</p>
        </Link>
        <Link to="/pharmacy/bookings" className="cp-stat-card">
          <p className="cp-stat-card__label">Upcoming queue</p>
          <p className="cp-stat-card__value">{isLoading ? '—' : stats.upcomingBookings}</p>
        </Link>
        <Link to="/pharmacy/prescriptions" className="cp-stat-card">
          <p className="cp-stat-card__label">PDF prescriptions issued</p>
          <p className="cp-stat-card__value">{isLoading ? '—' : stats.prescriptions}</p>
        </Link>
        <div className="cp-stat-card">
          <p className="cp-stat-card__label">Online booking fees</p>
          <p className="cp-stat-card__value" style={{ color: 'var(--store)' }}>
            {isLoading ? '—' : `₹${Number(stats.revenue || 0).toLocaleString('en-IN')}`}
          </p>
        </div>
      </section>

      <section className="cp-services-grid" aria-label="Quick actions">
        <article className="cp-service-card">
          <div className="cp-service-card__icon" aria-hidden="true">
            <MapPin size={18} />
          </div>
          <h2>Location &amp; PDF Letterhead</h2>
          <p>
            Pin your GPS coordinates on the map and customize your pharmacy&apos;s prescription PDF
            header, tagline, license number, and accent color.
          </p>
          <Link to="/pharmacy/location" className="cp-btn cp-btn--secondary cp-btn--sm" style={{ marginTop: 'auto' }}>
            <span>Configure pharmacy</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </article>

        <article className="cp-service-card">
          <div className="cp-service-card__icon" aria-hidden="true">
            <Stethoscope size={18} />
          </div>
          <h2>Doctors &amp; Schedules</h2>
          <p>
            Add, edit, or remove doctors with consultation/booking fees, weekdays (e.g. Mon, Thu,
            Sat), specific visit dates, and exact time ranges.
          </p>
          <Link to="/pharmacy/doctors" className="cp-btn cp-btn--secondary cp-btn--sm" style={{ marginTop: 'auto' }}>
            <span>Manage doctors</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </article>

        <article className="cp-service-card">
          <div className="cp-service-card__icon" aria-hidden="true">
            <FileText size={18} />
          </div>
          <h2>Bookings &amp; Prescriptions</h2>
          <p>
            Track paid patient slots with token numbers, check patients in, and generate branded PDF
            prescriptions with doctor details auto-filled.
          </p>
          <div style={{ display: 'flex', gap: '8px', marginTop: 'auto' }}>
            <Link to="/pharmacy/bookings" className="cp-btn cp-btn--primary cp-btn--sm">
              <CalendarCheck size={14} aria-hidden="true" />
              <span>Bookings</span>
            </Link>
            <Link to="/pharmacy/prescriptions" className="cp-btn cp-btn--store cp-btn--sm">
              <span>Rx Desk</span>
            </Link>
          </div>
        </article>
      </section>
    </div>
  );
}
