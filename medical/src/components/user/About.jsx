import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { api } from '../../api/client';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const PRINCIPLES = [
  {
    title: 'Verified listings only',
    body: 'Doctors and medical stores are added and linked through authenticated administrative workflows rather than unmoderated crowdsourced posts.',
  },
  {
    title: 'Clear pricing before travel',
    body: 'Consultation fees in INR and weekly clinic days appear directly on every schedule card so families never face surprises at the counter.',
  },
  {
    title: 'Privacy-first access control',
    body: 'Patient profiles remain strictly behind authenticated admin permissions, with hardened password hashing, rate limiting, and session timeouts.',
  },
  {
    title: 'Built for everyday phones',
    body: 'Fast page loads, clean typography, and direct phone tap-to-call actions ensure the directory works reliably on mobile networks.',
  },
];

const ROADMAP = [
  {
    phase: 'Live now',
    title: 'Specialist directory, pharmacy listings and admin scheduling',
    description:
      'Live PostgreSQL-backed search across visiting specialists, partner medical stores, fees, and weekly clinic days.',
  },
  {
    phase: 'Next update',
    title: 'Online appointment slot requests and patient history',
    description:
      'Allow signed-in patients to request consultation dates directly against linked doctor-store schedules and track visit status.',
  },
  {
    phase: 'Planned',
    title: 'Live pharmacy inventory and prescription fulfillment',
    description:
      'Connect the Pharmacy Hub portal to persistent medicine stock tables and incoming patient prescription orders.',
  },
];

export default function About() {
  useDocumentTitle('About CarePulse');
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get('/api/discover/overview', { auth: false })
      .then((data) => {
        if (active && data?.counts) setCounts(data.counts);
      })
      .catch(() => {
        // Keep page graceful if API is temporarily unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main id="main-content">
      <section className="cp-page-banner">
        <div className="cp-container cp-page-banner__grid">
          <div>
            <p className="cp-kicker">
              <span className="cp-pulse-dot" aria-hidden="true" />
              <span>About CarePulse</span>
            </p>
            <h1>Making local specialist care easier to navigate</h1>
            <p className="cp-lead">
              Born in Ghatal, Paschim Medinipur, CarePulse solves a daily problem across Indian
              towns: finding out which specialist doctor visits which neighborhood medical store, on
              which days, and at what fee.
            </p>
          </div>

          {counts && (
            <div className="cp-page-banner__meta">
              <div className="cp-mini-stat">
                <span className="cp-mini-stat__num">{counts.doctors}</span>
                <span className="cp-mini-stat__label">Verified doctors</span>
              </div>
              <div className="cp-mini-stat">
                <span className="cp-mini-stat__num">{counts.stores}</span>
                <span className="cp-mini-stat__label">Partner stores</span>
              </div>
              <div className="cp-mini-stat">
                <span className="cp-mini-stat__num">{counts.schedules}</span>
                <span className="cp-mini-stat__label">Active schedules</span>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="cp-section">
        <div className="cp-container">
          <div className="cp-section-head">
            <div className="cp-section-head__copy">
              <p className="cp-kicker">Operating principles</p>
              <h2 className="cp-display-h2">How we design and run the platform</h2>
            </div>
          </div>

          <div className="cp-principles-grid">
            {PRINCIPLES.map((item) => (
              <article key={item.title} className="cp-service-card">
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="cp-section cp-section--surface">
        <div className="cp-container">
          <div className="cp-section-head">
            <div className="cp-section-head__copy">
              <p className="cp-kicker">Platform roadmap</p>
              <h2 className="cp-display-h2">Where CarePulse is headed next</h2>
            </div>
            <Link to="/contact" className="cp-btn cp-btn--primary">
              <span>Partner with us</span>
              <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>

          <ol className="cp-roadmap-list">
            {ROADMAP.map((entry) => (
              <li key={entry.title}>
                <span className="cp-badge cp-badge--info cp-mono">{entry.phase}</span>
                <div>
                  <strong>{entry.title}</strong>
                  <p>{entry.description}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}
