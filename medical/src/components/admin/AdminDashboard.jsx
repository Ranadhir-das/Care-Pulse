import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { api } from '../../api/client';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function AdminDashboard() {
  useDocumentTitle('Super Admin Overview');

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
    appointments: 0,
    prescriptions: 0,
    total_revenue: 0,
    open_inquiries: 0,
  };

  const statCards = [
    { title: 'Partner pharmacies', value: counts.stores, to: '/admin/stores' },
    { title: 'Active doctors', value: counts.doctors, to: '/admin/doctors' },
    { title: 'Registered patients', value: counts.patients, to: '/admin/patients' },
    { title: 'Total bookings', value: counts.appointments, to: '/admin/bookings' },
    { title: 'PDF Rx issued', value: counts.prescriptions, to: '/admin/bookings' },
    {
      title: 'Paid booking revenue',
      value: `₹${Number(counts.total_revenue || 0).toLocaleString('en-IN')}`,
      to: '/admin/bookings',
    },
  ];

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Super Admin <span>Overview</span>
          </h1>
          <p className="cp-page-subtitle">
            Centralized visibility across all pharmacies, visiting doctors, bookings, payments, and prescriptions.
          </p>
        </div>
        <button
          type="button"
          className="cp-btn cp-btn--secondary cp-btn--sm"
          onClick={fetchStats}
          disabled={isLoading}
        >
          <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>{isLoading ? 'Refreshing…' : 'Refresh'}</span>
        </button>
      </header>

      {error && (
        <div role="alert" className="cp-alert cp-alert--error">
          {error}
        </div>
      )}

      <section className="cp-stats-grid" aria-label="Platform key metrics">
        {statCards.map(({ title, value, to }) => (
          <Link key={title} to={to} className="cp-stat-card">
            <p className="cp-stat-card__label">{title}</p>
            <p className="cp-stat-card__value">{isLoading ? '—' : value}</p>
          </Link>
        ))}
      </section>

      <section className="cp-dashboard-panels" aria-label="Recent platform activity">
        <div className="cp-card">
          <div className="cp-card__header">
            <h2>Recent Bookings Across Pharmacies</h2>
            <Link to="/admin/bookings" className="cp-link-inline">
              View ledger
            </Link>
          </div>

          {isLoading ? (
            <p className="cp-muted">Loading bookings…</p>
          ) : data?.recentBookings?.length > 0 ? (
            <ul className="cp-activity-list">
              {data.recentBookings.map((b) => (
                <li key={b.id}>
                  <div>
                    <strong>{b.patient_name}</strong> · Dr. {b.doctor_name}
                    <div className="cp-cell-sub">
                      {b.pharmacy_name} · {b.appointment_date} ({b.slot_start_time})
                    </div>
                  </div>
                  <span className="cp-mono" style={{ fontWeight: 600 }}>
                    ₹{b.booking_fee_paid} ({b.status})
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="cp-muted">No bookings recorded yet.</p>
          )}
        </div>

        <div className="cp-card">
          <div className="cp-card__header">
            <h2>Recent Doctors &amp; Patients</h2>
            <Link to="/admin/users" className="cp-link-inline">
              Manage users
            </Link>
          </div>

          {isLoading ? (
            <p className="cp-muted">Loading…</p>
          ) : (
            <ul className="cp-activity-list">
              {(data?.recentDoctors || []).map((doc) => (
                <li key={`d-${doc.id}`}>
                  <strong>Dr. {doc.name}</strong>
                  <span>{doc.specialization}</span>
                </li>
              ))}
              {(data?.recentPatients || []).slice(0, 3).map((pt) => (
                <li key={`p-${pt.id}`}>
                  <strong>{pt.name}</strong>
                  <span>{pt.email}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
