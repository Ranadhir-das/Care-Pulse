import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Mail } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="cp-footer">
      <div className="cp-footer__grid">
        <section className="cp-footer__col">
          <h2 className="cp-footer__brand">
            Care<span>Pulse</span>
          </h2>
          <p>
            Streamlining healthcare access by connecting patients, verified specialists, and local
            partner medical stores.
          </p>
        </section>

        <nav className="cp-footer__col" aria-label="Footer quick links">
          <h3>Quick Links</h3>
          <ul>
            <li>
              <Link to="/">Home</Link>
            </li>
            <li>
              <Link to="/find-doctors">Find Doctors</Link>
            </li>
            <li>
              <Link to="/#services">Our Services</Link>
            </li>
            <li>
              <Link to="/#about">About Us</Link>
            </li>
            <li>
              <Link to="/login">Account Sign In</Link>
            </li>
          </ul>
        </nav>

        <section className="cp-footer__col">
          <h3>Contact Us</h3>
          <ul className="cp-footer__contact">
            <li>
              <MapPin size={16} aria-hidden="true" />
              <span>Ghatal, Paschim Medinipur, India</span>
            </li>
            <li>
              <Phone size={16} aria-hidden="true" />
              <span>+91 8927121713</span>
            </li>
            <li>
              <Mail size={16} aria-hidden="true" />
              <span>support@carepulse.com</span>
            </li>
          </ul>
        </section>
      </div>

      <div className="cp-footer__bottom">
        <p>&copy; {new Date().getFullYear()} CarePulse. All rights reserved. Built by Ranadhir.</p>
      </div>
    </footer>
  );
}
