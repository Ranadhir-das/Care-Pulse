import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Phone, Store, ArrowRight, Navigation, Star } from 'lucide-react';
import { api } from '../../api/client';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function Pharmacies() {
  useDocumentTitle('Partner Clinics & Pharmacies');
  const searchId = useId();

  const [clinics, setClinics] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await api.get('/api/discover/clinics', { auth: false });
      setClinics(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Unable to load partner clinics right now.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalDoctors = useMemo(
    () => clinics.reduce((sum, c) => sum + (c.doctors?.length || 0), 0),
    [clinics]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return clinics;
    return clinics.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(term) ||
        (c.address || '').toLowerCase().includes(term) ||
        (c.city || '').toLowerCase().includes(term) ||
        (c.doctors || []).some((d) => (d.name || '').toLowerCase().includes(term))
    );
  }, [clinics, search]);

  return (
    <main id="main-content">
      <section className="cp-page-banner">
        <div className="cp-container cp-page-banner__grid">
          <div>
            <p className="cp-kicker">
              <span className="cp-pulse-dot" aria-hidden="true" />
              <span>Partner Clinics &amp; Pharmacies</span>
            </p>
            <h1>Neighborhood Clinics &amp; Pharmacies</h1>
            <p className="cp-lead">
              Every partner pharmacy &amp; clinic hosts multiple visiting specialists with separate
              chambers and live online slot booking.
            </p>
          </div>
          <div className="cp-page-banner__meta">
            <div className="cp-mini-stat">
              <span className="cp-mini-stat__num">{clinics.length}</span>
              <span className="cp-mini-stat__label">Active Clinics</span>
            </div>
            <div className="cp-mini-stat">
              <span className="cp-mini-stat__num">{totalDoctors}</span>
              <span className="cp-mini-stat__label">Visiting Doctors</span>
            </div>
          </div>
        </div>
      </section>

      <section className="cp-section cp-section--tight">
        <div className="cp-container">
          <div className="cp-section-head" style={{ marginBottom: '24px' }}>
            <search style={{ flex: '1 1 320px', maxWidth: '480px' }}>
              <div className="cp-search-input-wrap">
                <label htmlFor={searchId} className="visually-hidden">
                  Filter clinics by name, city, or doctor
                </label>
                <Search size={18} strokeWidth={1.5} aria-hidden="true" />
                <input
                  id={searchId}
                  type="search"
                  placeholder="Search clinic, pharmacy, neighborhood, or doctor…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </search>
            <Link to="/contact?topic=partner-store" className="cp-btn cp-btn--secondary">
              Register your clinic / pharmacy
            </Link>
          </div>

          {error && (
            <div role="alert" className="cp-alert cp-alert--error">
              {error}
            </div>
          )}

          {isLoading ? (
            <div className="cp-empty-state" aria-busy="true">
              <div className="cp-spinner" aria-hidden="true" />
              <p>Loading partner clinics…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="cp-empty-state">
              <Store size={32} aria-hidden="true" />
              <h2>No matching clinics found</h2>
              <p>Try a different city, clinic name, or clear your search.</p>
            </div>
          ) : (
            <div className="cp-pharmacy-grid">
              {filtered.map((clinic) => (
                <article key={clinic.id} className="cp-pharmacy-card">
                  <div className="cp-pharmacy-card__header">
                    <div>
                      <span className="cp-badge cp-badge--info" style={{ textTransform: 'capitalize', marginBottom: '6px' }}>
                        {clinic.clinic_type}
                      </span>
                      <h2>{clinic.name}</h2>
                    </div>
                    {clinic.directions_url && (
                      <a
                        href={clinic.directions_url}
                        target="_blank"
                        rel="noreferrer"
                        className="cp-icon-btn"
                        aria-label={`Get directions to ${clinic.name}`}
                        title="Open Google Maps Route"
                      >
                        <Navigation size={15} aria-hidden="true" />
                      </a>
                    )}
                  </div>

                  <ul className="cp-pharmacy-card__meta">
                    <li>
                      <MapPin size={15} aria-hidden="true" />
                      <span>
                        {clinic.address}
                        {clinic.city ? `, ${clinic.city}` : ''}
                      </span>
                    </li>
                    {clinic.phone && (
                      <li>
                        <Phone size={15} aria-hidden="true" />
                        <a href={`tel:${clinic.phone.replace(/\s+/g, '')}`} className="cp-mono" style={{ textDecoration: 'none' }}>
                          {clinic.phone}
                        </a>
                      </li>
                    )}
                  </ul>

                  <div className="cp-pharmacy-roster">
                    <p className="cp-pharmacy-roster__title">
                      Visiting Doctors ({clinic.doctors?.length || 0})
                    </p>
                    {clinic.doctors?.length > 0 ? (
                      <ul className="cp-pharmacy-roster__list">
                        {clinic.doctors.map((doc) => (
                          <li key={doc.id}>
                            <div>
                              <strong>Dr. {doc.name}</strong>{' '}
                              <span className="cp-room-tag">{doc.room_label}</span>
                              <div className="cp-cell-sub">
                                {doc.specialization} · {doc.available_days} ({doc.time_range})
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span className="cp-mono" style={{ fontWeight: 600 }}>
                                ₹{doc.consultation_fee}
                              </span>
                              <Link to={`/book/${doc.id}`} className="cp-btn cp-btn--primary cp-btn--sm">
                                Book
                              </Link>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="cp-muted" style={{ margin: 0, fontSize: '13px' }}>
                        No visiting doctors scheduled yet.
                      </p>
                    )}
                  </div>

                  <div style={{ marginTop: 'auto', paddingTop: '4px' }}>
                    <Link
                      to={`/doctors?q=${encodeURIComponent(clinic.name)}`}
                      className="cp-btn cp-btn--secondary cp-btn--full cp-btn--sm"
                    >
                      <span>Compare all doctors here</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
