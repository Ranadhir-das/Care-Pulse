import React, { useState, useEffect, useCallback, useMemo, useRef, useId } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  Clock,
  Star,
  Navigation,
  Crosshair,
  SlidersHorizontal,
  X,
  Scale,
  Calendar,
  Building2,
  RotateCcw,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const TIME_OPTIONS = [
  { id: 'all', label: 'Any Time' },
  { id: 'morning', label: 'Morning (6–12)' },
  { id: 'afternoon', label: 'Afternoon (12–5)' },
  { id: 'evening', label: 'Evening (5–10)' },
];

const WEEKDAYS = [
  { id: 'all', label: 'Any' },
  { id: '1', label: 'Mon' },
  { id: '2', label: 'Tue' },
  { id: '3', label: 'Wed' },
  { id: '4', label: 'Thu' },
  { id: '5', label: 'Fri' },
  { id: '6', label: 'Sat' },
  { id: '0', label: 'Sun' },
];

const FEE_OPTIONS = [
  { id: '', label: 'Any Fee' },
  { id: '400', label: 'Under ₹400' },
  { id: '500', label: 'Under ₹500' },
  { id: '600', label: 'Under ₹600' },
  { id: '800', label: 'Under ₹800' },
];

const DISTANCE_OPTIONS = [
  { id: '', label: 'Any Distance' },
  { id: '2', label: 'Within 2 km' },
  { id: '5', label: 'Within 5 km' },
  { id: '10', label: 'Within 10 km' },
  { id: '25', label: 'Within 25 km' },
];

const RATING_OPTIONS = [
  { id: '', label: 'All Ratings' },
  { id: '4.5', label: '4.5★ & up' },
  { id: '4', label: '4.0★ & up' },
  { id: '3.5', label: '3.5★ & up' },
];

export default function Specialists() {
  useDocumentTitle('Find Doctors & Book Slots');
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [specialty, setSpecialty] = useState(searchParams.get('specialty') || 'all');
  const [timeOfDay, setTimeOfDay] = useState('all');
  const [day, setDay] = useState('all');
  const [maxFee, setMaxFee] = useState('');
  const [maxDistanceKm, setMaxDistanceKm] = useState('');
  const [minRating, setMinRating] = useState('');
  const [sort, setSort] = useState('recommended');
  const [coords, setCoords] = useState(null);
  const [locating, setLocating] = useState(false);

  const [doctors, setDoctors] = useState([]);
  const [allSpecialties, setAllSpecialties] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const dialogRef = useRef(null);
  const searchId = useId();

  useEffect(() => {
    api
      .get('/api/discover/overview', { auth: false })
      .then((res) => {
        if (Array.isArray(res?.specialties)) {
          setAllSpecialties(res.specialties.map((s) => s.specialization));
        }
      })
      .catch(() => {});
  }, []);

  const fetchDoctors = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (specialty !== 'all') params.set('specialty', specialty);
      if (timeOfDay !== 'all') params.set('timeOfDay', timeOfDay);
      if (day !== 'all') params.set('day', day);
      if (maxFee) params.set('maxFee', maxFee);
      if (minRating) params.set('minRating', minRating);
      if (coords) {
        params.set('lat', String(coords.lat));
        params.set('lng', String(coords.lng));
        if (maxDistanceKm) params.set('maxDistanceKm', maxDistanceKm);
      }
      if (sort) params.set('sort', sort);

      const data = await api.get(`/api/discover/doctors?${params.toString()}`, { auth: false });
      setDoctors(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.message || 'Could not load doctors.');
    } finally {
      setIsLoading(false);
    }
  }, [query, specialty, timeOfDay, day, maxFee, maxDistanceKm, minRating, coords, sort, toast]);

  useEffect(() => {
    const t = setTimeout(fetchDoctors, 180);
    return () => clearTimeout(t);
  }, [fetchDoctors]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (compareOpen && !dialog.open) dialog.showModal();
    if (!compareOpen && dialog.open) dialog.close();
  }, [compareOpen]);

  const detectLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setSort('distance');
        setLocating(false);
        toast.success('GPS detected! Doctors sorted by nearest clinic.');
      },
      () => {
        // Fallback to Ghatal center for local demo testing if permission blocked
        setCoords({ lat: 22.666, lng: 87.7429 });
        setSort('distance');
        setLocating(false);
        toast.info('Using Ghatal central coordinates to show clinic distances.');
      },
      { timeout: 6000 }
    );
  };

  const resetFilters = () => {
    setQuery('');
    setSpecialty('all');
    setTimeOfDay('all');
    setDay('all');
    setMaxFee('');
    setMaxDistanceKm('');
    setMinRating('');
    setSort('recommended');
    setSearchParams({});
  };

  const toggleCompare = (id) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        toast.info('Compare up to 3 doctors side-by-side.');
        return prev;
      }
      return [...prev, id];
    });
  };

  const comparedItems = useMemo(
    () => doctors.filter((d) => compareIds.includes(d.id)),
    [doctors, compareIds]
  );

  const activeFilterCount = [
    specialty !== 'all',
    timeOfDay !== 'all',
    day !== 'all',
    Boolean(maxFee),
    Boolean(maxDistanceKm && coords),
    Boolean(minRating),
  ].filter(Boolean).length;

  return (
    <main id="main-content">
      {/* Compact Search Header */}
      <section className="cp-page-banner cp-page-banner--compact">
        <div className="cp-container">
          <div className="cp-ecom-head">
            <div>
              <p className="cp-kicker">
                <span className="cp-pulse-dot" aria-hidden="true" />
                <span>Smart Doctor &amp; Clinic Finder</span>
              </p>
              <h1>Find &amp; Book Visiting Doctors</h1>
              <p className="cp-lead" style={{ marginBottom: 0 }}>
                Search by disease or specialty, filter by time slot, clinic distance, fee, and verified ratings.
              </p>
            </div>
            <button
              type="button"
              className={`cp-btn cp-btn--sm ${coords ? 'cp-btn--store' : 'cp-btn--secondary'}`}
              onClick={detectLocation}
              disabled={locating}
            >
              <Crosshair size={15} aria-hidden="true" />
              <span>{locating ? 'Locating…' : coords ? 'GPS Active (Distance On)' : 'Use My Location'}</span>
            </button>
          </div>

          <div className="cp-ecom-search-bar">
            <div className="cp-search-inline" style={{ flex: '1 1 300px' }}>
              <label htmlFor={searchId} className="visually-hidden">
                Search by disease, symptom, doctor name, specialty, or clinic
              </label>
              <Search size={17} className="cp-search-inline__icon" aria-hidden="true" />
              <input
                id={searchId}
                type="search"
                placeholder="Search disease (Fever, Chest Pain, Acne), specialty, doctor, or clinic…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <select
              className="cp-select-control cp-select-control--compact"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort doctors"
            >
              <option value="recommended">Sort: Recommended</option>
              <option value="distance">Nearest Clinic First</option>
              <option value="rating">Highest Rated First</option>
              <option value="fee_asc">Fee: Low to High</option>
              <option value="fee_desc">Fee: High to Low</option>
              <option value="soonest">Soonest Available</option>
            </select>

            <button
              type="button"
              className="cp-btn cp-btn--secondary cp-btn--sm cp-ecom-filter-toggle"
              onClick={() => setMobileFiltersOpen((v) => !v)}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}</span>
            </button>
          </div>
        </div>
      </section>

      {/* E-Commerce 2-Column Faceted Layout */}
      <section className="cp-section cp-section--tight">
        <div className="cp-container cp-ecom-layout">
          {/* Left Sticky Filter Sidebar */}
          <aside
            className={`cp-ecom-filters ${mobileFiltersOpen ? 'cp-ecom-filters--open' : ''}`}
            aria-label="Filter doctors"
          >
            <div className="cp-ecom-filters__head">
              <h2>
                <SlidersHorizontal size={15} aria-hidden="true" /> Filters
              </h2>
              {activeFilterCount > 0 && (
                <button type="button" className="cp-link-btn" onClick={resetFilters}>
                  <RotateCcw size={12} aria-hidden="true" /> Reset
                </button>
              )}
            </div>

            {/* Time of Day */}
            <div className="cp-facet">
              <h3>Consultation Time</h3>
              <div className="cp-facet-pills">
                {TIME_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`cp-chip ${timeOfDay === opt.id ? 'cp-chip--active' : ''}`}
                    aria-pressed={timeOfDay === opt.id}
                    onClick={() => setTimeOfDay(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Visiting Day */}
            <div className="cp-facet">
              <h3>Visiting Day</h3>
              <div className="cp-facet-pills">
                {WEEKDAYS.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    className={`cp-chip ${day === w.id ? 'cp-chip--active' : ''}`}
                    aria-pressed={day === w.id}
                    onClick={() => setDay(w.id)}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Specialty */}
            <div className="cp-facet">
              <h3>Specialty</h3>
              <select
                className="cp-select-control cp-select-control--compact"
                style={{ inlineSize: '100%' }}
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                aria-label="Filter by specialty"
              >
                <option value="all">All Specialties</option>
                {allSpecialties.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            {/* Distance */}
            <div className="cp-facet">
              <h3>Clinic Distance</h3>
              {!coords ? (
                <button
                  type="button"
                  className="cp-btn cp-btn--secondary cp-btn--sm cp-btn--full"
                  onClick={detectLocation}
                >
                  <Crosshair size={14} aria-hidden="true" />
                  <span>Enable GPS for Distance</span>
                </button>
              ) : (
                <div className="cp-facet-pills">
                  {DISTANCE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id || 'any'}
                      type="button"
                      className={`cp-chip ${maxDistanceKm === opt.id ? 'cp-chip--active' : ''}`}
                      aria-pressed={maxDistanceKm === opt.id}
                      onClick={() => setMaxDistanceKm(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Consultation Fee */}
            <div className="cp-facet">
              <h3>Consultation Fee</h3>
              <div className="cp-facet-pills">
                {FEE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id || 'any'}
                    type="button"
                    className={`cp-chip ${maxFee === opt.id ? 'cp-chip--active' : ''}`}
                    aria-pressed={maxFee === opt.id}
                    onClick={() => setMaxFee(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Doctor Reviews & Rating */}
            <div className="cp-facet">
              <h3>Doctor Rating</h3>
              <div className="cp-facet-pills">
                {RATING_OPTIONS.map((opt) => (
                  <button
                    key={opt.id || 'any'}
                    type="button"
                    className={`cp-chip ${minRating === opt.id ? 'cp-chip--active' : ''}`}
                    aria-pressed={minRating === opt.id}
                    onClick={() => setMinRating(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          {/* Right Results Grid */}
          <div className="cp-ecom-results">
            <div className="cp-ecom-results__meta">
              <span>
                Showing <strong>{doctors.length}</strong>{' '}
                {doctors.length === 1 ? 'doctor' : 'doctors'}
                {query ? ` for “${query}”` : ''}
              </span>
              {activeFilterCount > 0 && (
                <button type="button" className="cp-link-btn" onClick={resetFilters}>
                  Clear filters
                </button>
              )}
            </div>

            {isLoading ? (
              <div className="cp-empty-state" aria-busy="true">
                <div className="cp-spinner" aria-hidden="true" />
                <p>Searching visiting doctors…</p>
              </div>
            ) : doctors.length === 0 ? (
              <div className="cp-empty-state">
                <Search size={32} aria-hidden="true" />
                <h2>No matching doctors found</h2>
                <p>Try broadening your distance, fee range, or consultation time filter.</p>
                <button type="button" className="cp-btn cp-btn--primary cp-btn--sm" onClick={resetFilters}>
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="cp-ecom-grid">
                {doctors.map((doc) => {
                  const selected = compareIds.includes(doc.id);
                  return (
                    <article
                      key={doc.id}
                      className={`cp-ecom-card ${selected ? 'cp-doctor-card--selected' : ''}`}
                    >
                      <div className="cp-ecom-card__top">
                        <div>
                          <div className="cp-row-title-line" style={{ marginBottom: '4px' }}>
                            <span className="cp-rating-pill">
                              <Star size={12} fill="currentColor" aria-hidden="true" />
                              <span>{doc.rating_avg > 0 ? doc.rating_avg.toFixed(1) : 'New'}</span>
                              {doc.rating_count > 0 && <small>({doc.rating_count})</small>}
                            </span>
                            <span className="cp-badge cp-badge--info">{doc.specialization}</span>
                            {doc.distance_km !== null && (
                              <span className="cp-distance-pill">{doc.distance_km} km</span>
                            )}
                          </div>
                          <h2>Dr. {doc.name}</h2>
                          <p className="cp-ecom-card__qual">
                            {doc.qualification} · {doc.experience_years} yrs exp
                          </p>
                        </div>

                        <div className="cp-ecom-card__price">
                          <span className="cp-ecom-card__fee cp-mono">₹{doc.consultation_fee}</span>
                          <small className="cp-muted">Book ₹{doc.booking_fee} online</small>
                        </div>
                      </div>

                      {/* Disease tags */}
                      {doc.diseases?.length > 0 && (
                        <div className="cp-tag-list">
                          {doc.diseases.slice(0, 5).map((d) => (
                            <span key={d} className="cp-tag">
                              {d}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Clinic, Chamber Room & Schedule Details */}
                      <div className="cp-ecom-card__info">
                        <div>
                          <Building2 size={14} aria-hidden="true" />
                          <span>
                            <strong>{doc.clinic_name}</strong> ·{' '}
                            <span className="cp-room-tag">{doc.room_label}</span>
                          </span>
                        </div>
                        <div>
                          <MapPin size={14} aria-hidden="true" />
                          <span>
                            {doc.clinic_address}
                            {doc.city ? `, ${doc.city}` : ''}
                          </span>
                        </div>
                        <div>
                          <Clock size={14} aria-hidden="true" />
                          <span className="cp-mono">
                            {doc.available_days} · {doc.time_range}
                          </span>
                        </div>
                        {doc.next_available_date && (
                          <div>
                            <Calendar size={14} aria-hidden="true" />
                            <span>
                              Next slot: <strong>{doc.next_available_date.weekday}, {doc.next_available_date.date}</strong>
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="cp-ecom-card__actions">
                        <Link to={`/book/${doc.id}`} className="cp-btn cp-btn--primary cp-btn--sm">
                          Book Slot
                        </Link>
                        {doc.directions_url && (
                          <a
                            href={doc.directions_url}
                            target="_blank"
                            rel="noreferrer"
                            className="cp-btn cp-btn--secondary cp-btn--sm"
                          >
                            <Navigation size={14} aria-hidden="true" />
                            <span>Route</span>
                          </a>
                        )}
                        <button
                          type="button"
                          className={`cp-btn cp-btn--sm ${selected ? 'cp-btn--store' : 'cp-btn--ghost'}`}
                          onClick={() => toggleCompare(doc.id)}
                        >
                          <Scale size={14} aria-hidden="true" />
                          <span>{selected ? 'Comparing' : 'Compare'}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Floating Compare Dock */}
      {compareIds.length > 0 && (
        <div className="cp-compare-dock" role="region" aria-label="Doctor comparison tray">
          <div className="cp-compare-dock__inner">
            <span>
              <strong>{compareIds.length}</strong> {compareIds.length === 1 ? 'doctor' : 'doctors'} selected for comparison
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="cp-btn cp-btn--primary cp-btn--sm"
                disabled={compareIds.length < 2}
                onClick={() => setCompareOpen(true)}
              >
                Compare Side-by-Side
              </button>
              <button
                type="button"
                className="cp-btn cp-btn--secondary cp-btn--sm"
                onClick={() => setCompareIds([])}
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      <dialog
        ref={dialogRef}
        className="cp-dialog cp-dialog--wide"
        onCancel={(e) => {
          e.preventDefault();
          setCompareOpen(false);
        }}
      >
        <div className="cp-dialog__body">
          <div className="cp-dialog__header">
            <div>
              <h2 className="cp-dialog__title">Compare Visiting Doctors</h2>
              <p className="cp-muted" style={{ margin: 0 }}>
                Side-by-side fees, ratings, visiting timings, and clinic distance
              </p>
            </div>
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
                  {comparedItems.map((i) => (
                    <th scope="col" key={i.id}>
                      Dr. {i.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Rating</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.id} className="cp-mono">
                      ★ {i.rating_avg.toFixed(1)} ({i.rating_count} reviews)
                    </td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Specialty</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.id}>{i.specialization} ({i.qualification})</td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Consultation Fee</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.id} className="cp-fee-text">
                      ₹{i.consultation_fee} (Book ₹{i.booking_fee})
                    </td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Clinic &amp; Chamber</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.id}>
                      <strong>{i.clinic_name}</strong> ({i.room_label})
                      {i.distance_km !== null && (
                        <div className="cp-cell-sub">{i.distance_km} km away</div>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Schedule &amp; Timing</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.id} className="cp-mono">
                      {i.available_days} · {i.time_range}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td><strong>Action</strong></td>
                  {comparedItems.map((i) => (
                    <td key={i.id}>
                      <Link
                        to={`/book/${i.id}`}
                        className="cp-btn cp-btn--primary cp-btn--sm"
                        onClick={() => setCompareOpen(false)}
                      >
                        Book Slot
                      </Link>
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
