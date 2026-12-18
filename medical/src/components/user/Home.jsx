import React, { useState, useEffect, useId } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  MapPin,
  ArrowRight,
  Stethoscope,
  HeartPulse,
  Baby,
  Bone,
  Sparkles,
  Activity,
  Check,
  Phone,
} from 'lucide-react';
import { api } from '../../api/client';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import heroClinicImg from '../../assets/img/hero-clinic.jpg';

const FEATURED_SPECIALTIES = [
  {
    name: 'Cardiology',
    summary: 'Heart screenings, ECG reviews, hypertension and chest pain follow-ups',
    icon: HeartPulse,
  },
  {
    name: 'General Medicine',
    summary: 'Primary consultations, seasonal fevers, diabetes and chronic care plans',
    icon: Stethoscope,
  },
  {
    name: 'Pediatrics',
    summary: 'Child wellness checkups, immunization guidance and pediatric nutrition',
    icon: Baby,
  },
  {
    name: 'Orthopedics',
    summary: 'Joint pain, sports injuries, back care and fracture rehabilitation',
    icon: Bone,
  },
  {
    name: 'Dermatology',
    summary: 'Skin, hair and allergy consultations with prescription skincare follow-ups',
    icon: Sparkles,
  },
  {
    name: 'Internal Medicine',
    summary: 'Thyroid management, multi-condition reviews and diagnostic coordination',
    icon: Activity,
  },
];

const HOME_FAQS = [
  {
    q: 'How does CarePulse connect doctors and neighborhood medical stores?',
    a: 'Administrators verify each visiting specialist and link them to the local partner medical stores where they hold outpatient clinics, complete with weekly visiting days and upfront consultation fees.',
  },
  {
    q: 'Are consultation fees shown upfront before I visit?',
    a: 'Yes. Every schedule listing shows the standard consultation fee in INR alongside the visiting days and store contact details so you can confirm availability before traveling.',
  },
  {
    q: 'Do I need an account to browse specialists and partner pharmacies?',
    a: 'No. Searching specialists, checking weekly schedules, and viewing partner store addresses are open to everyone. Creating a patient account prepares your profile for upcoming appointment booking.',
  },
  {
    q: 'How can a local medical store list its visiting doctors on CarePulse?',
    a: 'Store owners can submit an onboarding request on the Contact page. Once verified by our regional administrator, your store receives a dedicated Pharmacy Hub account and public directory profile.',
  },
];

export default function Home() {
  useDocumentTitle('Home');
  const navigate = useNavigate();
  const heroSearchId = useId();

  const [query, setQuery] = useState('');
  const [schedules, setSchedules] = useState([]);
  const [stores, setStores] = useState([]);
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      api.get('/api/public/chambers', { auth: false }),
      api.get('/api/stores', { auth: false }),
      api.get('/api/public/overview', { auth: false }),
    ])
      .then(([schedRes, storeRes, overviewRes]) => {
        if (!active) return;
        if (schedRes.status === 'fulfilled' && Array.isArray(schedRes.value)) {
          setSchedules(schedRes.value);
        }
        if (storeRes.status === 'fulfilled' && Array.isArray(storeRes.value)) {
          setStores(storeRes.value);
        }
        if (overviewRes.status === 'fulfilled' && overviewRes.value) {
          setOverview(overviewRes.value);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleHeroSearch = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/specialists?q=${encodeURIComponent(trimmed)}` : '/specialists');
  };

  const counts = overview?.counts;
  const dbSpecialties = overview?.specialties || [];

  // Merge live DB specialty counts into featured specialties
  const specialtyCards = FEATURED_SPECIALTIES.map((spec) => {
    const match = dbSpecialties.find(
      (db) => db.specialization?.toLowerCase() === spec.name.toLowerCase()
    );
    return {
      ...spec,
      count: match ? match.doctor_count : null,
    };
  });

  // Also append any live DB specialty not already in the featured 6
  dbSpecialties.forEach((db) => {
    const exists = specialtyCards.some(
      (card) => card.name.toLowerCase() === db.specialization?.toLowerCase()
    );
    if (!exists && db.specialization) {
      specialtyCards.unshift({
        name: db.specialization,
        summary: 'Verified visiting specialist consultations available at partner medical stores',
        icon: Stethoscope,
        count: db.doctor_count,
      });
    }
  });

  return (
    <main id="main-content">
      {/* Scene Hero with Bespoke Sunlit Clinic Photograph */}
      <section className="cp-scene-hero">
        <div className="cp-scene-hero__bg" aria-hidden="true">
          <img src={heroClinicImg} alt="" fetchPriority="high" />
        </div>

        <div className="cp-scene-hero__inner">
          <div className="cp-scene-hero__copy">
            <p className="cp-kicker">
              <span className="cp-pulse-dot" aria-hidden="true" />
              <span>Regional specialist and pharmacy network</span>
            </p>
            <h1>
              Specialist care at your <span>neighborhood pharmacy</span>
            </h1>
            <p className="cp-scene-hero__subhead">
              Find verified visiting doctors, compare consultation fees in INR, and check weekly
              clinic days at trusted local medical stores before you step out.
            </p>

            <search>
              <form className="cp-hero-search" onSubmit={handleHeroSearch}>
                <label htmlFor={heroSearchId} className="visually-hidden">
                  Search specialists by name, specialty, or medical store
                </label>
                <Search size={18} strokeWidth={1.5} className="cp-hero-search__icon" aria-hidden="true" />
                <input
                  id={heroSearchId}
                  name="q"
                  type="search"
                  placeholder="Doctor, specialty, or store name"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  autoCorrect="off"
                />
                <button type="submit" className="cp-btn cp-btn--primary">
                  Search directory
                </button>
              </form>
            </search>

            <div className="cp-hero-actions">
              <Link to="/specialists" className="cp-btn cp-btn--dark">
                <span>Browse all specialists</span>
                <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
              </Link>
              <Link to="/pharmacies" className="cp-btn cp-btn--secondary">
                View partner pharmacies
              </Link>
            </div>
          </div>

          {/* Live Product Moment: Real Visiting Schedule Ledger */}
          <div className="cp-schedule-board" aria-label="Live visiting specialist schedules">
            <div className="cp-schedule-board__top">
              <div className="cp-schedule-board__title">
                <span className="cp-pulse-dot" aria-hidden="true" />
                <span>Live visiting schedules</span>
              </div>
              <div className="cp-schedule-board__stats">
                <span>{counts ? `${counts.doctors} specialists` : 'Live directory'}</span>
                <span>{counts ? `${counts.stores} partner stores` : ''}</span>
                <span>{counts ? `${counts.schedules} active clinics` : ''}</span>
              </div>
            </div>

            {isLoading ? (
              <div style={{ padding: '20px 4px' }} className="cp-muted">
                Loading current visiting schedules…
              </div>
            ) : schedules.length > 0 ? (
              <div className="cp-schedule-board__rows">
                {schedules.slice(0, 4).map((item) => {
                  const docName = item.doctor_name || item.name;
                  const storeName = item.pharmacy_name || item.store_name;
                  const scheduleId = item.schedule_id ?? item.assignment_id;
                  return (
                    <div
                      className="cp-schedule-row"
                      key={scheduleId ?? `${item.doctor_id}-${item.pharmacy_id ?? item.store_id}`}
                    >
                      <div className="cp-schedule-row__doc">
                        <strong>Dr. {docName}</strong>
                        <span>{item.specialization}</span>
                      </div>
                      <div className="cp-schedule-row__store">
                        <MapPin size={16} strokeWidth={1.5} aria-hidden="true" />
                        <span>{storeName}</span>
                      </div>
                      <div className="cp-schedule-row__days">
                        <div>{item.available_days}</div>
                        {item.time_range && (
                          <span className="cp-mono" style={{ fontSize: '11.5px', color: 'var(--muted)' }}>
                            {item.time_range}
                          </span>
                        )}
                      </div>
                      <div className="cp-schedule-row__fee">
                        ₹{Number(item.consultation_fee || 0).toLocaleString('en-IN')}
                      </div>
                      {scheduleId ? (
                        <Link
                          to={`/book/${scheduleId}`}
                          className="cp-btn cp-btn--primary cp-btn--sm"
                        >
                          Book slot
                        </Link>
                      ) : (
                        <Link
                          to={`/specialists?q=${encodeURIComponent(docName)}`}
                          className="cp-btn cp-btn--secondary cp-btn--sm"
                        >
                          Details
                        </Link>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ padding: '20px 4px' }} className="cp-muted">
                Visiting schedules are updated by CarePulse administrators.{' '}
                <Link to="/specialists">Open the full directory</Link>.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* How CarePulse Works */}
      <section className="cp-section cp-section--surface">
        <div className="cp-container">
          <div className="cp-section-head">
            <div className="cp-section-head__copy">
              <p className="cp-kicker">How it works</p>
              <h2 className="cp-display-h2">From search to clinic visit in three steps</h2>
              <p className="cp-lead">
                Skip phone chains and outdated paper boards. Every listing carries verified store
                locations, visiting days, and consultation fees.
              </p>
            </div>
            <Link to="/care-services" className="cp-btn cp-btn--secondary">
              Explore care services
            </Link>
          </div>

          <div className="cp-steps-grid">
            <article className="cp-step-card">
              <span className="cp-step-card__num">01</span>
              <h3>Search by disease & compare</h3>
              <p>
                Search visiting doctors by symptom or specialty, enable GPS to see distance in km,
                and compare consultation fees, weekly days, and timings side-by-side.
              </p>
            </article>

            <article className="cp-step-card">
              <span className="cp-step-card__num">02</span>
              <h3>Reserve your exact time slot</h3>
              <p>
                Pick an open visiting date and time slot, pay the upfront booking fee online, and
                receive your instant Token # sent directly to the pharmacy desk.
              </p>
            </article>

            <article className="cp-step-card">
              <span className="cp-step-card__num">03</span>
              <h3>Track countdown & prescriptions</h3>
              <p>
                Follow the live countdown timer and Google Maps directions to the pharmacy, then
                download your branded PDF prescription anytime from your patient dashboard.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Browse by Specialty */}
      <section className="cp-section">
        <div className="cp-container">
          <div className="cp-section-head">
            <div className="cp-section-head__copy">
              <p className="cp-kicker">Clinical departments</p>
              <h2 className="cp-display-h2">Browse visiting specialists by department</h2>
              <p className="cp-lead">
                Select a clinical area to jump straight into matching visiting specialists.
              </p>
            </div>
            <Link to="/specialists" className="cp-btn cp-btn--ghost">
              <span>View full directory</span>
              <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          <div className="cp-specialty-grid">
            {specialtyCards.slice(0, 6).map(({ name, summary, icon: Icon, count }) => (
              <Link
                key={name}
                to={`/specialists?q=${encodeURIComponent(name)}`}
                className="cp-specialty-card"
              >
                <div>
                  <div className="cp-specialty-card__top">
                    <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
                    {count !== null && (
                      <span className="cp-mono" style={{ fontSize: '12px' }}>
                        {count} {count === 1 ? 'doctor' : 'doctors'}
                      </span>
                    )}
                  </div>
                  <h3 style={{ marginTop: '14px' }}>{name}</h3>
                  <p>{summary}</p>
                </div>
                <div className="cp-specialty-card__foot">
                  <span>View clinics</span>
                  <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Partner Pharmacies + Onboarding Split */}
      <section className="cp-section cp-section--surface">
        <div className="cp-container">
          <div className="cp-section-head">
            <div className="cp-section-head__copy">
              <p className="cp-kicker">Neighborhood pharmacies</p>
              <h2 className="cp-display-h2">Verified partner medical stores</h2>
              <p className="cp-lead">
                Partner stores host weekly specialist chambers and coordinate patient visits across
                the region.
              </p>
            </div>
            <Link to="/pharmacies" className="cp-btn cp-btn--secondary">
              All partner pharmacies
            </Link>
          </div>

          <div className="cp-split-block">
            <div className="cp-store-ledger">
              {stores.length > 0 ? (
                stores.slice(0, 4).map((store) => (
                  <div key={store.id} className="cp-store-ledger__item">
                    <div>
                      <h3>{store.store_name}</h3>
                      <p>{store.address}</p>
                    </div>
                    <div className="cp-mono" style={{ fontSize: '13px', color: 'var(--ink-secondary)' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Phone size={14} strokeWidth={1.5} aria-hidden="true" />
                        {store.contact_info}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="cp-muted">
                  Partner medical store listings appear here as stores join CarePulse.
                </p>
              )}
            </div>

            <aside className="cp-partner-panel" aria-label="Medical store partnership">
              <div>
                <h3>Host visiting specialists at your pharmacy</h3>
                <p>
                  Bring your chamber schedule online so local patients can discover visiting doctors
                  and reach your counter directly.
                </p>
                <ul className="cp-partner-panel__list">
                  <li>
                    <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Published doctor schedules and upfront consultation fees</span>
                  </li>
                  <li>
                    <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Dedicated Pharmacy Hub login for store managers</span>
                  </li>
                  <li>
                    <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Admin-verified profiles with zero third-party listing fees</span>
                  </li>
                </ul>
              </div>
              <div>
                <Link to="/contact?topic=partner-store" className="cp-btn cp-btn--primary">
                  Request store onboarding
                </Link>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {/* Common Patient Questions */}
      <section className="cp-section" aria-labelledby="home-faq-heading">
        <div className="cp-container">
          <div className="cp-checklist-grid">
            <div>
              <p className="cp-kicker">Patient help</p>
              <h2 id="home-faq-heading" className="cp-display-h2">
                Common questions before a visit
              </h2>
              <p className="cp-lead" style={{ marginBottom: '20px' }}>
                Need assistance finding a specialist or registering your pharmacy? Our regional desk
                is available Monday through Saturday.
              </p>
              <Link to="/contact" className="cp-btn cp-btn--secondary">
                Contact regional support
              </Link>
            </div>

            <div className="cp-accordion">
              {HOME_FAQS.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}</summary>
                  <div className="cp-accordion__answer">{item.a}</div>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
