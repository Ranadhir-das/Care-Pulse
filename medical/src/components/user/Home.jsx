import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, FileHeart, Pill, ShieldCheck, Stethoscope, Building2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function Home() {
  useDocumentTitle('Home');
  const { isAuthenticated, user } = useAuth();

  const primaryActionPath = !isAuthenticated
    ? '/signup'
    : user?.role === 'admin'
      ? '/admin'
      : user?.role === 'store'
        ? '/store'
        : '/find-doctors';

  const primaryActionLabel = !isAuthenticated
    ? 'Get Started'
    : user?.role === 'admin'
      ? 'Open Admin Dashboard'
      : user?.role === 'store'
        ? 'Open Store Portal'
        : 'Browse Specialists';

  return (
    <main id="main-content" className="cp-home">
      <section className="cp-hero">
        <div className="cp-hero__inner">
          <div className="cp-hero__content">
            <p className="cp-eyebrow">Healthcare Management Platform</p>
            <h1>
              Your Health Is Our <span>Top Priority</span>
            </h1>
            <p className="cp-hero__lead">
              Discover trusted specialists visiting medical stores near you, view transparent
              consultation fees and weekly schedules, and coordinate care from one unified platform.
            </p>
            <div className="cp-hero__actions">
              <Link to={primaryActionPath} className="cp-btn cp-btn--primary">
                {primaryActionLabel}
              </Link>
              <Link to="/find-doctors" className="cp-btn cp-btn--secondary">
                Find Doctors
              </Link>
            </div>
          </div>

          <div className="cp-hero__visual" aria-hidden="true">
            <div className="cp-hero__card">
              <div className="cp-hero__card-item">
                <Stethoscope size={22} />
                <div>
                  <strong>Verified Specialists</strong>
                  <span>Search by name, specialty, or condition</span>
                </div>
              </div>
              <div className="cp-hero__card-item">
                <Building2 size={22} />
                <div>
                  <strong>Local Medical Stores</strong>
                  <span>Up-to-date store visiting schedules &amp; fees</span>
                </div>
              </div>
              <div className="cp-hero__card-item">
                <ShieldCheck size={22} />
                <div>
                  <strong>Role-Protected Access</strong>
                  <span>Dedicated portals for admins and pharmacies</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="services" className="cp-section">
        <div className="cp-section__inner">
          <div className="cp-section__header">
            <h2>Core Services</h2>
            <p>Everything needed to connect patients, clinicians, and community pharmacies.</p>
          </div>

          <div className="cp-features-grid">
            <article className="cp-feature-card">
              <div className="cp-feature-card__icon" aria-hidden="true">
                <CalendarCheck size={28} />
              </div>
              <h3>Doctor Schedules</h3>
              <p>
                Find which days specialists visit nearby medical stores along with upfront
                consultation fees in INR.
              </p>
            </article>

            <article className="cp-feature-card">
              <div className="cp-feature-card__icon" aria-hidden="true">
                <FileHeart size={28} />
              </div>
              <h3>Patient Directory</h3>
              <p>
                Role-protected administrative record management with fast search and secure
                authenticated access.
              </p>
            </article>

            <article className="cp-feature-card">
              <div className="cp-feature-card__icon" aria-hidden="true">
                <Pill size={28} />
              </div>
              <h3>Pharmacy Hub</h3>
              <p>
                Dedicated store portals designed to coordinate linked specialists, stock, and
                patient prescription requests.
              </p>
            </article>
          </div>
        </div>
      </section>

      <section id="about" className="cp-section cp-section--muted">
        <div className="cp-section__inner cp-about">
          <h2>About CarePulse</h2>
          <p>
            CarePulse bridges the gap between visiting specialist doctors, local medical stores, and
            patients in regional communities. Administrators manage verified doctor profiles,
            partner stores, and visiting schedules so patients always know where and when to find
            the right care.
          </p>
        </div>
      </section>
    </main>
  );
}
