import React, { useState, useEffect, useCallback, useMemo, useRef, useId } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Calendar,
  Phone,
  Stethoscope,
  X,
  Copy,
  RotateCcw,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function Specialists() {
  useDocumentTitle('Specialists Directory');
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialQuery = searchParams.get('q') || '';
  const initialSpecialty = searchParams.get('specialty') || 'all';

  const [results, setResults] = useState([]);
  const [search, setSearch] = useState(initialQuery);
  const [selectedSpecialty, setSelectedSpecialty] = useState(initialSpecialty);
  const [selectedDay, setSelectedDay] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeClinic, setActiveClinic] = useState(null);

  const searchId = useId();
  const dayId = useId();
  const sortId = useId();
  const dialogRef = useRef(null);
  const dialogTitleId = useId();

  const loadDirectory = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await api.get('/api/doctors/search', { auth: false });
      setResults(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Unable to load the specialist directory right now.');
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  // Keep local state in sync when arriving via query string links
  useEffect(() => {
    const qParam = searchParams.get('q') || '';
    const specParam = searchParams.get('specialty') || 'all';
    setSearch(qParam);
    setSelectedSpecialty(specParam);
  }, [searchParams]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (activeClinic && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    } else if (!activeClinic && dialog.open) {
      dialog.close();
    }
  }, [activeClinic]);

  const specialties = useMemo(() => {
    const unique = new Set();
    results.forEach((item) => {
      if (item.specialization) unique.add(item.specialization.trim());
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [results]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();

    const matches = results.filter((item) => {
      if (
        selectedSpecialty !== 'all' &&
        (item.specialization || '').toLowerCase() !== selectedSpecialty.toLowerCase()
      ) {
        return false;
      }

      if (
        selectedDay !== 'all' &&
        !(item.available_days || '').toLowerCase().includes(selectedDay.toLowerCase())
      ) {
        return false;
      }

      if (!term) return true;

      const expertiseText = Array.isArray(item.disease_expertise)
        ? item.disease_expertise.join(' ')
        : String(item.disease_expertise || '');

      return (
        (item.name || '').toLowerCase().includes(term) ||
        (item.specialization || '').toLowerCase().includes(term) ||
        (item.store_name || '').toLowerCase().includes(term) ||
        (item.address || '').toLowerCase().includes(term) ||
        expertiseText.toLowerCase().includes(term)
      );
    });

    const sorted = [...matches];
    if (sortBy === 'fee-asc') {
      sorted.sort((a, b) => Number(a.consultation_fee || 0) - Number(b.consultation_fee || 0));
    } else if (sortBy === 'fee-desc') {
      sorted.sort((a, b) => Number(b.consultation_fee || 0) - Number(a.consultation_fee || 0));
    } else {
      sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }

    return sorted;
  }, [results, search, selectedSpecialty, selectedDay, sortBy]);

  const hasFilters =
    Boolean(search.trim()) || selectedSpecialty !== 'all' || selectedDay !== 'all';

  const resetFilters = () => {
    setSearch('');
    setSelectedSpecialty('all');
    setSelectedDay('all');
    setSortBy('name');
    setSearchParams({});
  };

  const copyContact = async (phone) => {
    try {
      await navigator.clipboard.writeText(phone);
      toast.success('Store phone number copied.');
    } catch {
      toast.info(`Store phone: ${phone}`);
    }
  };

  return (
    <main id="main-content">
      <section className="cp-page-banner">
        <div className="cp-container cp-page-banner__grid">
          <div>
            <p className="cp-kicker">
              <span className="cp-pulse-dot" aria-hidden="true" />
              <span>Specialist directory</span>
            </p>
            <h1>Find visiting specialists</h1>
            <p className="cp-lead">
              Compare verified visiting doctors across partner medical stores by specialty, clinic
              day, expertise, and consultation fee.
            </p>
          </div>
          <div className="cp-page-banner__meta">
            <div className="cp-mini-stat">
              <span className="cp-mini-stat__num">{results.length}</span>
              <span className="cp-mini-stat__label">Active schedules</span>
            </div>
            <div className="cp-mini-stat">
              <span className="cp-mini-stat__num">{specialties.length}</span>
              <span className="cp-mini-stat__label">Specialties listed</span>
            </div>
          </div>
        </div>
      </section>

      <section className="cp-section cp-section--tight">
        <div className="cp-container">
          <search>
            <div className="cp-directory-controls">
              <div className="cp-search-input-wrap">
                <label htmlFor={searchId} className="visually-hidden">
                  Search doctors by name, specialty, condition, or medical store
                </label>
                <Search size={18} strokeWidth={1.5} aria-hidden="true" />
                <input
                  id={searchId}
                  type="search"
                  placeholder="Search doctor, specialty, condition, or store"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  autoCorrect="off"
                />
              </div>

              <div>
                <label htmlFor={dayId} className="visually-hidden">
                  Filter by visiting day
                </label>
                <select
                  id={dayId}
                  className="cp-select-control"
                  value={selectedDay}
                  onChange={(e) => setSelectedDay(e.target.value)}
                >
                  <option value="all">All visiting days</option>
                  {WEEKDAYS.map((day) => (
                    <option key={day} value={day}>
                      Visits on {day}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor={sortId} className="visually-hidden">
                  Sort results
                </label>
                <select
                  id={sortId}
                  className="cp-select-control"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="name">Sort: Name (A–Z)</option>
                  <option value="fee-asc">Fee: Low to high</option>
                  <option value="fee-desc">Fee: High to low</option>
                </select>
              </div>
            </div>
          </search>

          {specialties.length > 0 && (
            <div className="cp-chip-bar" role="group" aria-label="Filter by specialty">
              <button
                type="button"
                className="cp-chip"
                aria-pressed={selectedSpecialty === 'all'}
                onClick={() => setSelectedSpecialty('all')}
              >
                All specialties
              </button>
              {specialties.map((spec) => (
                <button
                  key={spec}
                  type="button"
                  className="cp-chip"
                  aria-pressed={selectedSpecialty.toLowerCase() === spec.toLowerCase()}
                  onClick={() => setSelectedSpecialty(spec)}
                >
                  {spec}
                </button>
              ))}
            </div>
          )}

          <div className="cp-results-bar">
            <span className="cp-mono">
              Showing {filtered.length} of {results.length} clinic{' '}
              {results.length === 1 ? 'listing' : 'listings'}
            </span>
            {hasFilters && (
              <button
                type="button"
                className="cp-btn cp-btn--ghost cp-btn--sm"
                onClick={resetFilters}
              >
                <RotateCcw size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Reset filters</span>
              </button>
            )}
          </div>

          {error && (
            <div role="alert" className="cp-alert cp-alert--error">
              <span>{error}</span>
              <button
                type="button"
                className="cp-btn cp-btn--secondary cp-btn--sm"
                onClick={loadDirectory}
              >
                Retry
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="cp-empty-state" aria-busy="true">
              <div className="cp-spinner" aria-hidden="true" />
              <p>Loading specialist schedules…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="cp-empty-state">
              <Stethoscope size={32} strokeWidth={1.5} aria-hidden="true" />
              <h2>No matching specialists found</h2>
              <p>
                {hasFilters
                  ? 'Try clearing a filter or searching with another specialty or store name.'
                  : 'No specialist clinic schedules have been linked yet.'}
              </p>
              {hasFilters ? (
                <button type="button" className="cp-btn cp-btn--secondary" onClick={resetFilters}>
                  Clear all filters
                </button>
              ) : (
                <Link to="/contact?topic=doctor-listing" className="cp-btn cp-btn--secondary">
                  Request a doctor listing
                </Link>
              )}
            </div>
          ) : (
            <div className="cp-doctors-grid">
              {filtered.map((item) => {
                const expertise = Array.isArray(item.disease_expertise)
                  ? item.disease_expertise.filter(Boolean)
                  : [];

                return (
                  <article
                    className="cp-doctor-card"
                    key={item.assignment_id ?? `${item.doctor_id}-${item.store_id}`}
                  >
                    <div>
                      <div className="cp-doctor-card__head">
                        <div>
                          <h2>Dr. {item.name}</h2>
                          <p className="cp-doctor-card__specialty">{item.specialization}</p>
                        </div>
                        <div className="cp-doctor-card__fee-box">
                          <span className="cp-doctor-card__fee">
                            ₹{Number(item.consultation_fee || 0).toLocaleString('en-IN')}
                          </span>
                          <span className="cp-doctor-card__fee-label">per visit</span>
                        </div>
                      </div>

                      {expertise.length > 0 && (
                        <div className="cp-tag-list" aria-label="Condition expertise">
                          {expertise.map((tag) => (
                            <span key={tag} className="cp-tag">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      <ul className="cp-doctor-card__meta">
                        <li>
                          <MapPin size={16} strokeWidth={1.5} aria-hidden="true" />
                          <span>
                            <strong>{item.store_name}</strong>
                            {item.address ? `, ${item.address}` : ''}
                          </span>
                        </li>
                        <li>
                          <Calendar size={16} strokeWidth={1.5} aria-hidden="true" />
                          <span className="cp-mono" style={{ fontSize: '13px' }}>
                            {item.available_days || 'Schedule on request'}
                          </span>
                        </li>
                        {item.contact_info && (
                          <li>
                            <Phone size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span className="cp-mono" style={{ fontSize: '13px' }}>
                              {item.contact_info}
                            </span>
                          </li>
                        )}
                      </ul>
                    </div>

                    <div className="cp-doctor-card__actions">
                      <button
                        type="button"
                        className="cp-btn cp-btn--dark cp-btn--full"
                        onClick={() => setActiveClinic(item)}
                      >
                        Clinic schedule
                      </button>
                      {item.contact_info && (
                        <a
                          href={`tel:${item.contact_info.replace(/\s+/g, '')}`}
                          className="cp-btn cp-btn--secondary"
                        >
                          Call
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <dialog
        ref={dialogRef}
        className="cp-dialog"
        aria-labelledby={dialogTitleId}
        onCancel={(e) => {
          e.preventDefault();
          setActiveClinic(null);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) setActiveClinic(null);
        }}
      >
        {activeClinic && (
          <div className="cp-dialog__body">
            <div className="cp-dialog__header">
              <div>
                <h2 id={dialogTitleId} className="cp-dialog__title">
                  Dr. {activeClinic.name}
                </h2>
                <p className="cp-doctor-card__specialty">{activeClinic.specialization}</p>
              </div>
              <button
                type="button"
                className="cp-icon-btn"
                onClick={() => setActiveClinic(null)}
                aria-label="Close clinic schedule"
              >
                <X size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            <dl className="cp-detail-list">
              <div>
                <dt>Medical store</dt>
                <dd>{activeClinic.store_name}</dd>
              </div>
              {activeClinic.address && (
                <div>
                  <dt>Address</dt>
                  <dd>{activeClinic.address}</dd>
                </div>
              )}
              <div>
                <dt>Visiting days</dt>
                <dd className="cp-mono">{activeClinic.available_days}</dd>
              </div>
              <div>
                <dt>Consultation fee</dt>
                <dd className="cp-mono">
                  ₹{Number(activeClinic.consultation_fee || 0).toLocaleString('en-IN')}
                </dd>
              </div>
              {activeClinic.contact_info && (
                <div>
                  <dt>Store counter</dt>
                  <dd className="cp-mono">{activeClinic.contact_info}</dd>
                </div>
              )}
            </dl>

            <p className="cp-dialog__note">
              Call the store counter to reserve your consultation serial number. Direct online slot
              booking is planned in the upcoming CarePulse feature release.
            </p>

            <div className="cp-dialog__actions">
              {activeClinic.contact_info && (
                <button
                  type="button"
                  className="cp-btn cp-btn--secondary"
                  onClick={() => copyContact(activeClinic.contact_info)}
                >
                  <Copy size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Copy phone</span>
                </button>
              )}
              <button
                type="button"
                className="cp-btn cp-btn--primary"
                onClick={() => setActiveClinic(null)}
              >
                Done
              </button>
            </div>
          </div>
        )}
      </dialog>
    </main>
  );
}
