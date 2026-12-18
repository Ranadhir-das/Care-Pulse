import React, { useState, useEffect, useCallback, useRef, useId } from 'react';
import { Search, MapPin, Calendar, Phone, Stethoscope, X } from 'lucide-react';
import { api } from '../../api/client';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function FindDoctors() {
  useDocumentTitle('Find Doctors');

  const [results, setResults] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState(null);

  const searchId = useId();
  const dialogRef = useRef(null);
  const dialogTitleId = useId();

  const loadDoctors = useCallback(async (query = '') => {
    setIsLoading(true);
    setError('');
    try {
      const qs = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
      const data = await api.get(`/api/doctors/search${qs}`, { auth: false });
      setResults(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Unable to load doctor directory right now.');
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDoctors('');
  }, [loadDoctors]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (selectedDoctor && !dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    } else if (!selectedDoctor && dialog.open) {
      dialog.close();
    }
  }, [selectedDoctor]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadDoctors(search);
  };

  const normalizedTerm = search.trim().toLowerCase();
  const filtered = results.filter((item) => {
    if (!normalizedTerm) return true;
    const expertiseText = Array.isArray(item.disease_expertise)
      ? item.disease_expertise.join(' ')
      : String(item.disease_expertise || '');
    return (
      (item.name || '').toLowerCase().includes(normalizedTerm) ||
      (item.specialization || '').toLowerCase().includes(normalizedTerm) ||
      (item.store_name || '').toLowerCase().includes(normalizedTerm) ||
      expertiseText.toLowerCase().includes(normalizedTerm)
    );
  });

  return (
    <main id="main-content" className="cp-doctors-page">
      <div className="cp-doctors-header">
        <h1>
          Find the Best <span>Doctors</span> Near You
        </h1>
        <p>Search by doctor name, specialty, condition expertise, or medical store location.</p>

        <search>
          <form className="cp-search-bar" onSubmit={handleSearchSubmit}>
            <label htmlFor={searchId} className="visually-hidden">
              Search doctors by name, specialty, or medical store
            </label>
            <Search size={20} className="cp-search-bar__icon" aria-hidden="true" />
            <input
              id={searchId}
              name="q"
              type="search"
              placeholder="Search by name, specialty, or store…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoCorrect="off"
              spellCheck={false}
            />
            <button type="submit" className="cp-btn cp-btn--primary">
              Search
            </button>
          </form>
        </search>
      </div>

      {error && (
        <div role="alert" className="cp-alert cp-alert--error cp-doctors-status">
          <span>{error}</span>
          <button
            type="button"
            className="cp-btn cp-btn--secondary cp-btn--sm"
            onClick={() => loadDoctors(search)}
          >
            Retry
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="cp-empty-state" aria-busy="true">
          <div className="cp-spinner" aria-hidden="true" />
          <p>Loading available doctors…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="cp-empty-state">
          <Stethoscope size={36} aria-hidden="true" />
          <h2>No matching doctors found</h2>
          <p>
            {search
              ? 'Try clearing or broadening your search query.'
              : 'No doctors are currently linked to medical stores.'}
          </p>
          {search && (
            <button
              type="button"
              className="cp-btn cp-btn--secondary"
              onClick={() => {
                setSearch('');
                loadDoctors('');
              }}
            >
              Clear Search
            </button>
          )}
        </div>
      ) : (
        <section aria-label="Doctor directory results" className="cp-doctors-grid">
          {filtered.map((item) => {
            const expertise = Array.isArray(item.disease_expertise)
              ? item.disease_expertise.filter(Boolean)
              : [];

            return (
              <article
                className="cp-doctor-card"
                key={item.assignment_id ?? `${item.doctor_id}-${item.store_id}`}
              >
                <div className="cp-doctor-card__body">
                  <h2>Dr. {item.name}</h2>
                  <p className="cp-doctor-card__specialty">{item.specialization}</p>

                  {expertise.length > 0 && (
                    <div className="cp-tag-list" aria-label="Areas of expertise">
                      {expertise.map((tag) => (
                        <span key={tag} className="cp-tag">
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <ul className="cp-doctor-card__meta">
                    <li>
                      <MapPin size={16} aria-hidden="true" />
                      <span>
                        {item.store_name}
                        {item.address ? ` — ${item.address}` : ''}
                      </span>
                    </li>
                    <li>
                      <Calendar size={16} aria-hidden="true" />
                      <span>{item.available_days || 'Schedule TBD'}</span>
                    </li>
                    {item.contact_info && (
                      <li>
                        <Phone size={16} aria-hidden="true" />
                        <span>{item.contact_info}</span>
                      </li>
                    )}
                  </ul>

                  <p className="cp-doctor-card__fee">
                    ₹{Number(item.consultation_fee || 0).toLocaleString('en-IN')}
                    <span> / consultation</span>
                  </p>
                </div>

                <button
                  type="button"
                  className="cp-btn cp-btn--dark cp-btn--full"
                  onClick={() => setSelectedDoctor(item)}
                >
                  View Schedule &amp; Booking Info
                </button>
              </article>
            );
          })}
        </section>
      )}

      <dialog
        ref={dialogRef}
        className="cp-dialog"
        aria-labelledby={dialogTitleId}
        onCancel={(e) => {
          e.preventDefault();
          setSelectedDoctor(null);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) setSelectedDoctor(null);
        }}
      >
        {selectedDoctor && (
          <div className="cp-dialog__body">
            <div className="cp-dialog__header">
              <h2 id={dialogTitleId} className="cp-dialog__title">
                Dr. {selectedDoctor.name}
              </h2>
              <button
                type="button"
                className="cp-icon-btn"
                onClick={() => setSelectedDoctor(null)}
                aria-label="Close dialog"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <p className="cp-doctor-card__specialty">{selectedDoctor.specialization}</p>
            <dl className="cp-detail-list">
              <div>
                <dt>Medical Store</dt>
                <dd>{selectedDoctor.store_name}</dd>
              </div>
              {selectedDoctor.address && (
                <div>
                  <dt>Address</dt>
                  <dd>{selectedDoctor.address}</dd>
                </div>
              )}
              <div>
                <dt>Visiting Days</dt>
                <dd>{selectedDoctor.available_days}</dd>
              </div>
              <div>
                <dt>Consultation Fee</dt>
                <dd>₹{Number(selectedDoctor.consultation_fee || 0).toLocaleString('en-IN')}</dd>
              </div>
              {selectedDoctor.contact_info && (
                <div>
                  <dt>Store Contact</dt>
                  <dd>{selectedDoctor.contact_info}</dd>
                </div>
              )}
            </dl>
            <p className="cp-dialog__note">
              Online slot booking is coming in the next feature update. Contact the store directly
              to reserve your visit.
            </p>
            <div className="cp-dialog__actions">
              <button
                type="button"
                className="cp-btn cp-btn--primary"
                onClick={() => setSelectedDoctor(null)}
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
