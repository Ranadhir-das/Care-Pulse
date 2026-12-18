import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Phone, Store, ArrowRight, Copy } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function Pharmacies() {
  useDocumentTitle('Partner Pharmacies');
  const toast = useToast();
  const searchId = useId();

  const [stores, setStores] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [storesData, schedData] = await Promise.all([
        api.get('/api/stores', { auth: false }),
        api.get('/api/public/chambers', { auth: false }),
      ]);
      setStores(Array.isArray(storesData) ? storesData : []);
      setSchedules(Array.isArray(schedData) ? schedData : []);
    } catch (err) {
      setError(err.message || 'Unable to load partner pharmacies right now.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const doctorsByStore = useMemo(() => {
    const map = new Map();
    schedules.forEach((entry) => {
      const key = entry.pharmacy_id ?? entry.store_id ?? entry.pharmacy_name ?? entry.store_name;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(entry);
    });
    return map;
  }, [schedules]);

  const filteredStores = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return stores;
    return stores.filter(
      (store) =>
        (store.store_name || '').toLowerCase().includes(term) ||
        (store.address || '').toLowerCase().includes(term) ||
        (store.contact_info || '').toLowerCase().includes(term)
    );
  }, [stores, search]);

  const copyPhone = async (phone) => {
    try {
      await navigator.clipboard.writeText(phone);
      toast.success('Phone number copied.');
    } catch {
      toast.info(`Contact: ${phone}`);
    }
  };

  return (
    <main id="main-content">
      <section className="cp-page-banner">
        <div className="cp-container cp-page-banner__grid">
          <div>
            <p className="cp-kicker">
              <span className="cp-pulse-dot" aria-hidden="true" />
              <span>Partner medical stores</span>
            </p>
            <h1>Neighborhood pharmacies</h1>
            <p className="cp-lead">
              Browse verified partner medical stores hosting visiting specialist chambers, check
              their counter phone numbers, and see which doctors practice at each location.
            </p>
          </div>
          <div className="cp-page-banner__meta">
            <div className="cp-mini-stat">
              <span className="cp-mini-stat__num">{stores.length}</span>
              <span className="cp-mini-stat__label">Partner stores</span>
            </div>
            <div className="cp-mini-stat">
              <span className="cp-mini-stat__num">{schedules.length}</span>
              <span className="cp-mini-stat__label">Visiting chambers</span>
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
                  Filter pharmacies by name or address
                </label>
                <Search size={18} strokeWidth={1.5} aria-hidden="true" />
                <input
                  id={searchId}
                  type="search"
                  placeholder="Search pharmacy name or neighborhood"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </search>
            <Link to="/contact?topic=partner-store" className="cp-btn cp-btn--secondary">
              Register your medical store
            </Link>
          </div>

          {error && (
            <div role="alert" className="cp-alert cp-alert--error">
              <span>{error}</span>
              <button
                type="button"
                className="cp-btn cp-btn--secondary cp-btn--sm"
                onClick={loadData}
              >
                Retry
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="cp-empty-state" aria-busy="true">
              <div className="cp-spinner" aria-hidden="true" />
              <p>Loading partner pharmacies…</p>
            </div>
          ) : filteredStores.length === 0 ? (
            <div className="cp-empty-state">
              <Store size={32} strokeWidth={1.5} aria-hidden="true" />
              <h2>No matching pharmacies found</h2>
              <p>
                {search
                  ? 'Try searching with a different store name or locality.'
                  : 'No medical stores are registered in the directory yet.'}
              </p>
              {search && (
                <button
                  type="button"
                  className="cp-btn cp-btn--secondary"
                  onClick={() => setSearch('')}
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <div className="cp-pharmacy-grid">
              {filteredStores.map((store) => {
                const visitingDocs =
                  doctorsByStore.get(store.id) || doctorsByStore.get(store.store_name) || [];

                return (
                  <article key={store.id} className="cp-pharmacy-card">
                    <div className="cp-pharmacy-card__header">
                      <div>
                        <h2>{store.store_name}</h2>
                        <span className="cp-badge cp-badge--info cp-mono">
                          {visitingDocs.length}{' '}
                          {visitingDocs.length === 1 ? 'specialist' : 'specialists'}
                        </span>
                      </div>
                      {store.contact_info && (
                        <button
                          type="button"
                          className="cp-icon-btn"
                          onClick={() => copyPhone(store.contact_info)}
                          aria-label={`Copy phone number for ${store.store_name}`}
                        >
                          <Copy size={16} strokeWidth={1.5} aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <ul className="cp-pharmacy-card__meta">
                      <li>
                        <MapPin size={16} strokeWidth={1.5} aria-hidden="true" />
                        <span>{store.address}</span>
                      </li>
                      {store.contact_info && (
                        <li>
                          <Phone size={16} strokeWidth={1.5} aria-hidden="true" />
                          <a
                            href={`tel:${store.contact_info.replace(/\s+/g, '')}`}
                            className="cp-mono"
                            style={{ fontSize: '13px', textDecoration: 'none' }}
                          >
                            {store.contact_info}
                          </a>
                        </li>
                      )}
                    </ul>

                    <div className="cp-pharmacy-roster">
                      <p className="cp-pharmacy-roster__title">Visiting specialists</p>
                      {visitingDocs.length > 0 ? (
                        <ul className="cp-pharmacy-roster__list">
                          {visitingDocs.map((doc) => {
                            const docName = doc.doctor_name || doc.name;
                            const scheduleId = doc.schedule_id ?? doc.assignment_id;
                            return (
                              <li key={scheduleId ?? `${doc.doctor_id}-${store.id}`}>
                                <div>
                                  <strong>Dr. {docName}</strong>
                                  <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                                    {doc.specialization} · {doc.available_days}
                                    {doc.time_range ? ` (${doc.time_range})` : ''}
                                  </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span className="cp-mono" style={{ fontWeight: 600 }}>
                                    ₹{Number(doc.consultation_fee || 0).toLocaleString('en-IN')}
                                  </span>
                                  {scheduleId && (
                                    <Link
                                      to={`/book/${scheduleId}`}
                                      className="cp-btn cp-btn--primary cp-btn--sm"
                                    >
                                      Book
                                    </Link>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="cp-muted" style={{ margin: 0, fontSize: '13px' }}>
                          No visiting specialist schedules linked yet.
                        </p>
                      )}
                    </div>

                    <div style={{ marginTop: 'auto', paddingTop: '4px' }}>
                      <Link
                        to={`/specialists?q=${encodeURIComponent(store.store_name)}`}
                        className="cp-btn cp-btn--secondary cp-btn--full"
                      >
                        <span>View clinic schedules</span>
                        <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
