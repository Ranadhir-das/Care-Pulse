import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { api } from '../../api/client';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function AdminDashboard() {
  useDocumentTitle('Admin Dashboard');

  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await api.get('/api/admin/stats');
      setStats(data);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard statistics.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  const counts = stats?.counts || {
    doctors: 0,
    patients: 0,
    stores: 0,
    assignments: 0,
  };

  const statCards = [
    { title: 'Active doctors', value: counts.doctors, to: '/admin/doctors' },
    { title: 'Registered patients', value: counts.patients, to: '/admin/patients' },
    { title: 'Partner stores', value: counts.stores, to: '/admin/stores' },
    { title: 'Linked schedules', value: counts.assignments, to: '/admin/link-doctor' },
  ];

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>Hospital overview</h1>
          <p className="cp-page-subtitle">
            Live database summary across doctors, partner stores, and registered patients.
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

      <section className="cp-stats-grid" aria-label="Key metrics">
        {statCards.map(({ title, value, to }) => (
          <Link key={title} to={to} className="cp-stat-card">
            <p className="cp-stat-card__label">{title}</p>
            <p className="cp-stat-card__value">{isLoading ? '—' : value}</p>
          </Link>
        ))}
      </section>

      <section className="cp-dashboard-panels" aria-label="Recent records">
        <div className="cp-card">
          <div className="cp-card__header">
            <h2>Recent doctors</h2>
            <Link to="/admin/doctors" className="cp-link-inline">
              Manage all
            </Link>
          </div>

          {isLoading ? (
            <p className="cp-muted">Loading doctors…</p>
          ) : stats?.recentDoctors?.length > 0 ? (
            <ul className="cp-activity-list">
              {stats.recentDoctors.map((doc) => (
                <li key={doc.id}>
                  <strong>Dr. {doc.name}</strong>
                  <span>{doc.specialization}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="cp-muted">No doctors added yet.</p>
          )}
        </div>

        <div className="cp-card">
          <div className="cp-card__header">
            <h2>Recent patients</h2>
            <Link to="/admin/patients" className="cp-link-inline">
              View records
            </Link>
          </div>

          {isLoading ? (
            <p className="cp-muted">Loading patients…</p>
          ) : stats?.recentPatients?.length > 0 ? (
            <ul className="cp-activity-list">
              {stats.recentPatients.map((patient) => (
                <li key={patient.id}>
                  <strong>{patient.name}</strong>
                  <span>{patient.email}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="cp-muted">No patients registered yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
