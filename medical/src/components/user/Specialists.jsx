import React, { useState, useEffect, useCallback, useMemo, useRef, useId } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Calendar,
  Clock,
  Phone,
  Stethoscope,
  Crosshair,
  Scale,
  X,
  RotateCcw,
  ArrowRight,
  Navigation,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const WEEKDAY_OPTIONS = [
  { value: 'all', label: 'All visiting days' },
  { value: '1', label: 'Monday' },
  { value: '2', label: 'Tuesday' },
  { value: '3', label: 'Wednesday' },
  { value: '4', label: 'Thursday' },
  { value: '5', label: 'Friday' },
  { value: '6', label: 'Saturday' },
  { value: '0', label: 'Sunday' },
];

const formatDateShort = (iso) => {
  if (!iso) return 'Check schedule';
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
};

export default function Specialists() {
  useDocumentTitle('Find Specialists & Compare');
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [results, setResults] = useState([]);
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [selectedSpecialty, setSelectedSpecialty] = useState(searchParams.get('specialty') || 'all');
  const [selectedDay, setSelectedDay] = useState('all');
  const [sortBy, setSortBy] = useState('soonest');
  const [userLocation, setUserLocation] = useState(null);
  const [locating, setLocating] = useState(false);

  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const searchId = useId();
  const dayId = useId();
  const sortId = useId();
  const compareDialogRef = useRef(null);
  const compareTitleId = useId();

  const loadChambers = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (userLocation) {
        params.set('lat', String(userLocation.lat));
        params.set('lng', String(userLocation.lng));
      }
      params.set('sort', sortBy);

      const data = await api.get(`/api/public/chambers?${params.toString()}`, { auth: false });
      setResults(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Unable to load specialists right now.');
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }, [userLocation, sortBy]);

  useEffect(() => {
    loadChambers();
  }, [loadChambers]);

  useEffect(() => {
    const qParam = searchParams.get('q') || '';
    const specParam = searchParams.get('specialty') || 'all';
    setSearch(qParam);
    setSelectedSpecialty(specParam);
  }, [searchParams]);

  useEffect(() => {
    const dialog = compareDialogRef.current;
    if (!dialog) return;
    if (compareOpen && !dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    } else if (!compareOpen && dialog.open) {
      dialog.close();
    }
  }, [compareOpen]);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setSortBy('distance');
        setLocating(false);
        toast.success('Location detected. Showing distances and nearest chambers first.');
      },
      () => {
        setLocating(false);
        toast.info('Location access denied. You can still compare by fee and schedule.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const specialties = useMemo(() => {
    const set = new Set();
    results.forEach((r) => {
      if (r.specialization) set.add(r.specialization.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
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

      if (selectedDay !== 'all') {
        const dayNum = Number(selectedDay);
        const matchesWeekday = Array.isArray(item.weekdays) && item.weekdays.includes(dayNum);
        const matchesUpcoming = (item.upcoming_dates || []).some(
          (d) => new Date(`${d.date}T00:00:00`).getDay() === dayNum
        );
        if (!matchesWeekday && !matchesUpcoming) return false;
      }

      if (!term) return true;

      const haystack = [
        item.doctor_name,
        item.qualification,
        item.specialization,
        item.pharmacy_name,
        item.pharmacy_address,
        item.city,
        ...(item.disease_expertise || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return term
        .split(/\s+/)
        .filter(Boolean)
        .every((tok) => haystack.includes(tok));
    });

    const sorted = [...matches];
    if (sortBy === 'distance') {
      sorted.sort((a, b) => (a.distance_km ?? 99999) - (b.distance_km ?? 99999));
    } else if (sortBy === 'fee_asc') {
      sorted.sort((a, b) => a.consultation_fee - b.consultation_fee);
    } else if (sortBy === 'fee_desc') {
      sorted.sort((a, b) => b.consultation_fee - a.consultation_fee);
    } else if (sortBy === 'name') {
      sorted.sort((a, b) => a.doctor_name.localeCompare(b.doctor_name));
    }
    return sorted;
  }, [results, search, selectedSpecialty, selectedDay, sortBy]);

  const toggleCompare = (scheduleId) => {
    setCompareIds((prev) => {
      if (prev.includes(scheduleId)) return prev.filter((id) => id !== scheduleId);
      if (prev.length >= 3) {
        toast.info('You can compare up to 3 specialists side-by-side.');
        return prev;
      }
      return [...prev, scheduleId];
    });
  };

  const comparedItems = useMemo(
    () => results.filter((item) => compareIds.includes(item.schedule_id)),
    [results, compareIds]
  );

  const hasFilters = Boolean(search.trim()) || selectedSpecialty !== 'all' || selectedDay !== 'all';

  const resetFilters = () => {
    setSearch('');
    setSelectedSpecialty('all');
    setSelectedDay('all');
    setSortBy(userLocation ? 'distance' : 'soonest');
    setSearchParams({});
  };

  return (
    <main id="main-content">
      <section className="cp-page-banner">
        <div className="cp-container cp-page-banner__grid">
          <div>
            <p className="cp-kicker">
              <span className="cp-pulse-dot" aria-hidden="true" />
              <span>Disease &amp; Specialist Directory</span>
            </p>
            <h1>Find visiting specialists</h1>
            <p className="cp-lead">
              Search by disease, symptom, or specialty. Compare consultation fees, distance from
              your location, and visiting hours — then book your slot online.
            </p>
          </div>
          <div className="cp-page-banner__meta">
            <div className="cp-mini-stat">
              <span className="cp-mini-stat__num">{results.length}</span>
              <span className="cp-mini-stat__label">Active chambers</span>
            </div>
            <div className="cp-mini-stat">
              <span className="cp-mini-stat__num">{specialties.length}</span>
              <span className="cp-mini-stat__label">Specialties</span>
            </div>
          </div>
        </div>
      </section>

      <section className="cp-section cp-section--tight">
        <div className="cp-container">
          <div className="cp-directory-controls cp-directory-controls--v2">
            <div className="cp-search-input-wrap" role="search">
              <label htmlFor={searchId} className="visually-hidden">
                Search by disease, symptom, doctor name, or pharmacy
              </label>
              <Search size={18} strokeWidth={1.75} aria-hidden="true" />
              <input
                id={searchId}
                type="search"
                placeholder="Search disease (e.g. heart, leg pain, fever), doctor, or pharmacy"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoCorrect="off"
              />
            </div>

            <button
              type="button"
              className={`cp-btn ${userLocation ? 'cp-btn--primary' : 'cp-btn--secondary'}`}
              onClick={handleDetectLocation}
              disabled={locating}
            >
              <Crosshair size={16} aria-hidden="true" />
              <span>
                {locating ? 'Locating…' : userLocation ? 'Distance active' : 'Near me (km)'}
              </span>
            </button>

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
                {WEEKDAY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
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
                <option value="soonest">Sort: Earliest visit</option>
                <option value="distance">Sort: Nearest first</option>
                <option value="fee_asc">Fee: Low to high</option>
                <option value="fee_desc">Fee: High to low</option>
                <option value="name">Name (A–Z)</option>
              </select>
            </div>
          </div>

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
              Showing {filtered.length} of {results.length} bookable{' '}
              {results.length === 1 ? 'chamber' : 'chambers'}
            </span>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {compareIds.length >= 2 && (
                <button
                  type="button"
                  className="cp-btn cp-btn--primary cp-btn--sm"
                  onClick={() => setCompareOpen(true)}
                >
                  <Scale size={14} aria-hidden="true" />
                  <span>Compare ({compareIds.length})</span>
                </button>
              )}
              {hasFilters && (
                <button
                  type="button"
                  className="cp-btn cp-btn--ghost cp-btn--sm"
                  onClick={resetFilters}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Reset filters</span>
                </button>
              )}
            </div>
          </div>

          {error && (
            <div role="alert" className="cp-alert cp-alert--error">
              <span>{error}</span>
              <button
                type="button"
                className="cp-btn cp-btn--secondary cp-btn--sm"
                onClick={loadChambers}
              >
                Retry
              </button>
            </div>
          )}

          {isLoading ? (
            <div className="cp-empty-state" aria-busy="true">
              <div className="cp-spinner" aria-hidden="true" />
              <p>Loading specialist chambers and available slots…</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="cp-empty-state">
              <Stethoscope size={32} strokeWidth={1.5} aria-hidden="true" />
              <h2>No matching specialists found</h2>
              <p>
                {hasFilters
                  ? 'Try clearing a filter or searching for another disease, doctor, or pharmacy.'
                  : 'No specialist schedules are active right now.'}
              </p>
              {hasFilters && (
                <button type="button" className="cp-btn cp-btn--secondary" onClick={resetFilters}>
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <div className="cp-doctors-grid">
              {filtered.map((item) => {
                const isCompared = compareIds.includes(item.schedule_id);
                return (
                  <article
                    className={`cp-doctor-card ${isCompared ? 'cp-doctor-card--selected' : ''}`}
                    key={item.schedule_id}
                  >
                    <div>
                      <div className="cp-doctor-card__head">
                        <div>
                          <h2>Dr. {item.doctor_name}</h2>
                          <p className="cp-doctor-card__specialty">
                            {item.specialization}
                            {item.qualification ? ` · ${item.qualification}` : ''}
                          </p>
                        </div>
                        <div className="cp-doctor-card__fee-box">
                          <span className="cp-doctor-card__fee">
                            ₹{item.consultation_fee.toLocaleString('en-IN')}
                          </span>
                          <span className="cp-doctor-card__fee-label">
                            ₹{item.booking_fee} booking fee
                          </span>
                        </div>
                      </div>

                      {item.disease_expertise.length > 0 && (
                        <div className="cp-tag-list" aria-label="Diseases treated">
                          {item.disease_expertise.map((tag) => (
                            <span key={tag} className="cp-tag">
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      <ul className="cp-doctor-card__meta">
                        <li>
                          <MapPin size={16} strokeWidth={1.75} aria-hidden="true" />
                          <span>
                            <strong>{item.pharmacy_name}</strong>
                            {item.pharmacy_address ? `, ${item.pharmacy_address}` : ''}
                            {item.distance_km !== null && (
                              <span className="cp-distance-pill">{item.distance_km} km</span>
                            )}
                          </span>
                        </li>
                        <li>
                          <Clock size={16} strokeWidth={1.75} aria-hidden="true" />
                          <span className="cp-mono" style={{ fontSize: '12.5px' }}>
                            {item.available_days || item.time_range}
                          </span>
                        </li>
                        <li>
                          <Calendar size={16} strokeWidth={1.75} aria-hidden="true" />
                          <span>
                            Next visit:{' '}
                            <strong>
                              {item.next_available_date
                                ? formatDateShort(item.next_available_date.date)
                                : 'No upcoming dates'}
                            </strong>
                          </span>
                        </li>
                        {item.pharmacy_phone && (
                          <li>
                            <Phone size={16} strokeWidth={1.75} aria-hidden="true" />
                            <span className="cp-mono" style={{ fontSize: '12.5px' }}>
                              {item.pharmacy_phone}
                            </span>
                          </li>
                        )}
                      </ul>
                    </div>

                    <div className="cp-doctor-card__actions">
                      <Link
                        to={`/book/${item.schedule_id}`}
                        className="cp-btn cp-btn--primary cp-btn--full"
                      >
                        <span>Book slot</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        className={`cp-btn ${isCompared ? 'cp-btn--dark' : 'cp-btn--secondary'}`}
                        onClick={() => toggleCompare(item.schedule_id)}
                        aria-pressed={isCompared}
                        title="Compare fee, distance, and schedule"
                      >
                        <Scale size={15} aria-hidden="true" />
                        <span>{isCompared ? 'Added' : 'Compare'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Floating Comparison Bar */}
      {compareIds.length > 0 && (
        <div className="cp-compare-dock" role="region" aria-label="Doctor comparison tray">
          <div className="cp-compare-dock__inner">
            <span>
              <strong>{compareIds.length}</strong> specialist{compareIds.length === 1 ? '' : 's'}{' '}
              selected to compare
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="cp-btn cp-btn--ghost cp-btn--sm"
                onClick={() => setCompareIds([])}
              >
                Clear
              </button>
              <button
                type="button"
                className="cp-btn cp-btn--primary cp-btn--sm"
                onClick={() => setCompareOpen(true)}
                disabled={compareIds.length < 2}
              >
                <Scale size={14} aria-hidden="true" />
                <span>Compare now</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      <dialog
        ref={compareDialogRef}
        className="cp-dialog cp-dialog--wide"
        aria-labelledby={compareTitleId}
        onCancel={(e) => {
          e.preventDefault();
          setCompareOpen(false);
        }}
        onClick={(e) => {
          if (e.target === compareDialogRef.current) setCompareOpen(false);
        }}
      >
        <div className="cp-dialog__body">
          <div className="cp-dialog__header">
            <h2 id={compareTitleId} className="cp-dialog__title">
              Compare Specialists
            </h2>
            <button
              type="button"
              className="cp-icon-btn"
              onClick={() => setCompareOpen(false)}
              aria-label="Close comparison"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-label="Doctor comparison table"
            className="cp-table-wrapper"
            style={{ marginTop: '16px' }}
          >
            <table className="cp-table">
              <thead>
                <tr>
                  <th scope="col">Criteria</th>
                  {comparedItems.map((item) => (
                    <th scope="col" key={item.schedule_id}>
                      Dr. {item.doctor_name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Specialty</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.schedule_id}>{i.specialization} ({i.qualification})</td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Diseases treated</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.schedule_id}>{i.disease_expertise.join(', ') || '—'}</td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Consultation fee</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.schedule_id} className="cp-fee-text">
                      ₹{i.consultation_fee.toLocaleString('en-IN')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Online booking fee</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.schedule_id} className="cp-mono">
                      ₹{i.booking_fee} (₹{i.due_at_pharmacy} at counter)
                    </td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Pharmacy &amp; Distance</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.schedule_id}>
                      <strong>{i.pharmacy_name}</strong>
                      <div className="cp-cell-sub">{i.pharmacy_address}</div>
                      {i.distance_km !== null && (
                        <span className="cp-distance-pill">{i.distance_km} km away</span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Schedule &amp; Time</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.schedule_id} className="cp-mono" style={{ fontSize: '12.5px' }}>
                      {i.available_days}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Next available visit</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.schedule_id}>
                      {i.next_available_date ? formatDateShort(i.next_available_date.date) : '—'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Action</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.schedule_id}>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <Link
                          to={`/book/${i.schedule_id}`}
                          className="cp-btn cp-btn--primary cp-btn--sm"
                          onClick={() => setCompareOpen(false)}
                        >
                          Book slot
                        </Link>
                        {i.directions_url && (
                          <a
                            href={i.directions_url}
                            target="_blank"
                            rel="noreferrer"
                            className="cp-btn cp-btn--secondary cp-btn--sm"
                          >
                            <Navigation size={13} aria-hidden="true" />
                            <span>Map</span>
                          </a>
                        )}
                      </div>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </dialog>
    </main>
  );
}
