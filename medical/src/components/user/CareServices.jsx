import React from 'react';
import { Link } from 'react-router-dom';
import {
  Stethoscope,
  CalendarClock,
  Store,
  IndianRupee,
  ClipboardCheck,
  ShieldCheck,
  Check,
  ArrowRight,
} from 'lucide-react';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const CARE_PILLARS = [
  {
    icon: Stethoscope,
    title: 'Visiting specialist chambers',
    description:
      'Consult senior specialists who hold regular outpatient hours inside neighborhood medical stores rather than traveling hours to metro hospitals.',
  },
  {
    icon: CalendarClock,
    title: 'Verified weekly schedules',
    description:
      'Every specialist-store link is maintained by administrators so visiting days reflect current outpatient availability.',
  },
  {
    icon: IndianRupee,
    title: 'Transparent consultation fees',
    description:
      'Standard doctor fees are published upfront in INR alongside each medical store chamber so families can plan visits clearly.',
  },
  {
    icon: Store,
    title: 'Pharmacy counter coordination',
    description:
      'Reach the medical store counter directly to confirm serial slots and fill prescribed medicines immediately after your consultation.',
  },
  {
    icon: ClipboardCheck,
    title: 'Chronic care continuity',
    description:
      'Track recurring follow-ups for blood pressure, diabetes, thyroid, and cardiac care with specialists visiting the same local clinic.',
  },
  {
    icon: ShieldCheck,
    title: 'Role-protected clinic records',
    description:
      'Patient accounts, doctor directories, and pharmacy portals operate with server-enforced JWT role authorization and inactivity timeouts.',
  },
];

const VISIT_CHECKLIST = [
  'Call the partner medical store on the morning of the clinic to confirm serial order and doctor arrival time.',
  'Carry previous prescriptions, discharge summaries, and recent blood test or imaging reports in chronological order.',
  'Note down all current daily medications and dosages, including over-the-counter supplements.',
  'Arrive 15 minutes before your expected turn so counter registration is completed calmly.',
  'Ask the pharmacist to verify dosage timings and refill intervals before leaving the store.',
];

export default function CareServices() {
  useDocumentTitle('Care Services');

  return (
    <main id="main-content">
      <section className="cp-page-banner">
        <div className="cp-container cp-page-banner__grid">
          <div>
            <p className="cp-kicker">
              <span className="cp-pulse-dot" aria-hidden="true" />
              <span>Care services</span>
            </p>
            <h1>Practical outpatient care close to home</h1>
            <p className="cp-lead">
              CarePulse organizes specialist consultations, local pharmacy counters, and clinic
              schedules into one dependable regional directory.
            </p>
          </div>
          <div className="cp-page-banner__meta">
            <Link to="/specialists" className="cp-btn cp-btn--primary">
              <span>Browse specialists</span>
              <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <section className="cp-section">
        <div className="cp-container">
          <div className="cp-section-head">
            <div className="cp-section-head__copy">
              <p className="cp-kicker">What CarePulse offers</p>
              <h2 className="cp-display-h2">Built for patients, clinicians, and local pharmacies</h2>
            </div>
          </div>

          <div className="cp-services-grid">
            {CARE_PILLARS.map(({ icon: Icon, title, description }) => (
              <article key={title} className="cp-service-card">
                <div className="cp-service-card__icon" aria-hidden="true">
                  <Icon size={18} strokeWidth={1.5} />
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="cp-section cp-section--surface">
        <div className="cp-container">
          <div className="cp-checklist-grid">
            <div>
              <p className="cp-kicker">Preparing for your appointment</p>
              <h2 className="cp-display-h2">Before you visit a local chamber</h2>
              <p className="cp-lead" style={{ marginBottom: '24px' }}>
                A few simple steps help make the most of your specialist consultation at a partner
                medical store.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                <Link to="/specialists" className="cp-btn cp-btn--dark">
                  Find a specialist
                </Link>
                <Link to="/pharmacies" className="cp-btn cp-btn--secondary">
                  Browse pharmacies
                </Link>
              </div>
            </div>

            <ul className="cp-checklist">
              {VISIT_CHECKLIST.map((step) => (
                <li key={step}>
                  <Check size={18} strokeWidth={1.5} aria-hidden="true" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
