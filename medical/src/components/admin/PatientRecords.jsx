import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { Search, Users, CalendarCheck, FileText } from 'lucide-react';
import { api } from '../../api/client';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const calcAge = (dob) => {
  if (!dob) return null;
  const diff = Date.now() - new Date(dob).getTime();
  if (Number.isNaN(diff) || diff < 0) return null;
  return Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
};

export default function PatientRecords() {
  useDocumentTitle('Patient Records');

  const [patients, setPatients] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const searchId = useId();
  const tableCaptionId = useId();

  const fetchPatients = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await api.get('/api/auth/patients');
      setPatients(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load patient records.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const summary = useMemo(
    () => ({
      total: patients.length,
      activeVisitors: patients.filter((p) => Number(p.booking_count || 0) > 0).length,
      totalRx: patients.reduce((sum, p) => sum + Number(p.rx_count || 0), 0),
    }),
    [patients]
  );

  const normalized = searchTerm.trim().toLowerCase();
  const filteredPatients = patients.filter((p) => {
    if (!normalized) return true;
    return (
      (p.name || '').toLowerCase().includes(normalized) ||
      (p.email || '').toLowerCase().includes(normalized) ||
      (p.phone || '').toLowerCase().includes(normalized) ||
      (p.blood_group || '').toLowerCase().includes(normalized)
    );
  });

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Patient <span>Records</span>
          </h1>
          <p className="cp-page-subtitle">
            Registered patient profiles, demographics, visit counts, and prescription activity.
          </p>
        </div>
      </header>

      <section className="cp-kpi-grid cp-kpi-grid--3" aria-label="Patient directory metrics">
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Registered Patients</span>
            <span className="cp-kpi-icon cp-kpi-icon--blue" aria-hidden="true">
              <Users size={16} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : summary.total}</p>
        </div>
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Patients with Bookings</span>
            <span className="cp-kpi-icon cp-kpi-icon--sky" aria-hidden="true">
              <CalendarCheck size={16} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : summary.activeVisitors}</p>
        </div>
        <div className="cp-kpi-card">
          <div className="cp-kpi-card__top">
            <span className="cp-kpi-card__label">Total PDF Prescriptions</span>
            <span className="cp-kpi-icon cp-kpi-icon--emerald" aria-hidden="true">
              <FileText size={16} />
            </span>
          </div>
          <p className="cp-kpi-card__value">{isLoading ? '—' : summary.totalRx}</p>
        </div>
      </section>

      <div className="cp-toolbar-card">
        <search className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">
            Search patients by name, email, phone, or blood group
          </label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder="Search by name, email, phone, or blood group…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </search>
        <span className="cp-mono cp-muted" style={{ fontSize: '13px' }}>
          {filteredPatients.length} patients
        </span>
      </div>

      {error && (
        <div role="alert" className="cp-alert cp-alert--error">
          {error}
        </div>
      )}

      <div tabIndex={0} role="region" aria-labelledby={tableCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">
            Registered Patient Records
          </caption>
          <thead>
            <tr>
              <th scope="col">Patient</th>
              <th scope="col">Contact &amp; Address</th>
              <th scope="col">Demographics</th>
              <th scope="col">Visits &amp; Rx</th>
              <th scope="col">Last Visit</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  Loading patient records…
                </td>
              </tr>
            ) : filteredPatients.length === 0 ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  {searchTerm ? 'No matching patients found.' : 'No patients registered yet.'}
                </td>
              </tr>
            ) : (
              filteredPatients.map((p) => {
                const age = calcAge(p.dob);
                return (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name}</strong>
                      <div className="cp-cell-sub">{p.email}</div>
                    </td>
                    <td>
                      <div className="cp-mono" style={{ fontSize: '13px' }}>
                        {p.phone || '—'}
                      </div>
                      {p.address && <div className="cp-cell-sub">{p.address}</div>}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span style={{ textTransform: 'capitalize' }}>{p.gender || '—'}</span>
                        {age !== null && <span className="cp-cell-sub">· {age} yrs</span>}
                        {p.blood_group && (
                          <span className="cp-badge cp-badge--danger cp-mono">{p.blood_group}</span>
                        )}
                      </div>
                      {p.dob && (
                        <div className="cp-cell-sub">
                          DOB: {new Date(p.dob).toLocaleDateString('en-IN')}
                        </div>
                      )}
                    </td>
                    <td className="cp-mono" style={{ fontSize: '13px' }}>
                      <strong>{p.booking_count ?? 0}</strong> visits ·{' '}
                      <strong>{p.rx_count ?? 0}</strong> Rx
                    </td>
                    <td className="cp-mono" style={{ fontSize: '13px' }}>
                      {p.last_visit_date || <span className="cp-muted">No visits</span>}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
