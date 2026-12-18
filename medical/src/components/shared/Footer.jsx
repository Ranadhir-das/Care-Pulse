import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="cp-footer">
      <div className="cp-footer__grid">
        <section className="cp-footer__col">
          <div className="cp-footer__brand">
            <span className="cp-brand__mark" aria-hidden="true" />
            <span>
              Care<span style={{ color: '#60a5fa' }}>Pulse</span>
            </span>
          </div>
          <p>
            A community directory connecting patients with verified visiting specialist doctors at
            neighborhood medical stores.
          </p>
        </section>

        <nav className="cp-footer__col" aria-label="Directory links">
          <h3>Directory</h3>
          <ul>
            <li>
              <Link to="/">Home</Link>
            </li>
            <li>
              <Link to="/specialists">Specialists</Link>
            </li>
            <li>
              <Link to="/pharmacies">Partner pharmacies</Link>
            </li>
            <li>
              <Link to="/care-services">Care services</Link>
            </li>
          </ul>
        </nav>

        <nav className="cp-footer__col" aria-label="Organization links">
          <h3>Platform</h3>
          <ul>
            <li>
              <Link to="/about">About CarePulse</Link>
            </li>
            <li>
              <Link to="/contact">Contact and help</Link>
            </li>
            <li>
              <Link to="/contact?topic=partner-store">Register a medical store</Link>
            </li>
            <li>
              <Link to="/login">Account sign in</Link>
            </li>
          </ul>
        </nav>

        <section className="cp-footer__col">
          <h3>Regional desk</h3>
          <ul className="cp-footer__contact">
            <li>
              <MapPin size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Ghatal, Paschim Medinipur, India</span>
            </li>
            <li>
              <Phone size={15} strokeWidth={1.5} aria-hidden="true" />
              <span className="cp-mono">+91 8927121713</span>
            </li>
            <li>
              <Mail size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>support@carepulse.com</span>
            </li>
          </ul>
        </section>
      </div>

      <div className="cp-footer__bottom">
        <span>&copy; {new Date().getFullYear()} CarePulse. Built by Ranadhir.</span>
        <span>For medical emergencies, dial 108 or 112.</span>
      </div>
    </footer>
  );
}
