import React, { useState, useEffect, useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapPin, Phone, Mail, Clock, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const VALID_TOPICS = new Set(['patient-support', 'partner-store', 'doctor-listing', 'general']);

const HELP_FAQS = [
  {
    q: 'How long does medical store onboarding take?',
    a: 'Once you submit your store name, address, and contact details using the form above, our administrator verifies the pharmacy credentials and provisions your Store Portal login within 1 to 2 working days.',
  },
  {
    q: 'What if a doctor’s visiting day changes for a holiday?',
    a: 'Always confirm by calling the partner medical store counter listed on the specialist card on the morning of your visit, especially around regional holidays.',
  },
  {
    q: 'Can doctors request updates to their listed specialties or expertise?',
    a: 'Yes. Select "Doctor listing or update" in the inquiry form and include the doctor’s name and updated schedule details so an administrator can update the directory.',
  },
  {
    q: 'How is my personal registration data handled?',
    a: 'Patient accounts use bcrypt password hashing and authenticated JWT sessions. Patient directories are accessible only to verified CarePulse administrators.',
  },
];

export default function Contact() {
  useDocumentTitle('Contact & Help');
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const urlTopic = searchParams.get('topic');
  const initialTopic = VALID_TOPICS.has(urlTopic) ? urlTopic : 'patient-support';

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    topic: initialTopic,
    message: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submittedRef, setSubmittedRef] = useState(null);

  const nameId = useId();
  const emailId = useId();
  const phoneId = useId();
  const topicId = useId();
  const messageId = useId();

  useEffect(() => {
    if (VALID_TOPICS.has(urlTopic)) {
      setFormData((prev) => ({ ...prev, topic: urlTopic }));
    }
  }, [urlTopic]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const data = await api.post('/api/discover/contact', formData, { auth: false });
      setSubmittedRef(data.referenceId || 'RECEIVED');
      setFormData({
        name: '',
        email: '',
        phone: '',
        topic: initialTopic,
        message: '',
      });
      toast.success('Inquiry sent to the CarePulse regional desk.');
    } catch (err) {
      setError(err.message || 'Unable to send your inquiry right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main id="main-content">
      <section className="cp-page-banner">
        <div className="cp-container cp-page-banner__grid">
          <div>
            <p className="cp-kicker">
              <span className="cp-pulse-dot" aria-hidden="true" />
              <span>Contact and help</span>
            </p>
            <h1>Reach the CarePulse desk</h1>
            <p className="cp-lead">
              Get help finding a specialist, register your medical store as a CarePulse partner, or
              request an update to a doctor&apos;s chamber schedule.
            </p>
          </div>
        </div>
      </section>

      <section className="cp-section cp-section--tight">
        <div className="cp-container cp-contact-grid">
          <aside className="cp-contact-card" aria-label="Regional office contact details">
            <h2 style={{ fontSize: '20px', fontWeight: 500, marginBottom: '6px' }}>
              Regional support desk
            </h2>
            <p className="cp-muted" style={{ margin: 0 }}>
              Direct assistance for patients, visiting clinicians, and partner pharmacies.
            </p>

            <ul className="cp-contact-details">
              <li>
                <MapPin size={18} strokeWidth={1.5} aria-hidden="true" />
                <div>
                  <strong>Office location</strong>
                  <span>Ghatal, Paschim Medinipur, West Bengal, India</span>
                </div>
              </li>
              <li>
                <Phone size={18} strokeWidth={1.5} aria-hidden="true" />
                <div>
                  <strong>Phone helpline</strong>
                  <span className="cp-mono">+91 8927121713</span>
                </div>
              </li>
              <li>
                <Mail size={18} strokeWidth={1.5} aria-hidden="true" />
                <div>
                  <strong>Email</strong>
                  <span>support@carepulse.com</span>
                </div>
              </li>
              <li>
                <Clock size={18} strokeWidth={1.5} aria-hidden="true" />
                <div>
                  <strong>Support hours</strong>
                  <span>Monday – Saturday, 09:00 – 19:00 IST</span>
                </div>
              </li>
            </ul>

            <div className="cp-emergency-box" role="note">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 500, marginBottom: '4px' }}>
                <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Medical emergency notice</span>
              </div>
              CarePulse is an outpatient directory and does not handle emergency care. For urgent
              medical emergencies, dial <strong className="cp-mono">108</strong> or{' '}
              <strong className="cp-mono">112</strong> or go to the nearest emergency hospital
              immediately.
            </div>
          </aside>

          <section className="cp-contact-card" aria-label="Send an inquiry">
            <h2 style={{ fontSize: '20px', fontWeight: 500, marginBottom: '6px' }}>
              Send an inquiry
            </h2>
            <p className="cp-muted" style={{ marginBottom: '20px' }}>
              Choose a topic below so your message reaches the right coordinator.
            </p>

            {submittedRef && (
              <div className="cp-alert cp-alert--success" role="status">
                <CheckCircle2 size={18} strokeWidth={1.5} aria-hidden="true" />
                <span>
                  Inquiry received. Reference ID:{' '}
                  <strong className="cp-mono">{submittedRef}</strong>. Our desk will follow up
                  shortly.
                </span>
              </div>
            )}

            {error && (
              <div className="cp-alert cp-alert--error" role="alert">
                {error}
              </div>
            )}

            <form className="cp-contact-form" onSubmit={handleSubmit}>
              <div className="cp-field-row">
                <div className="cp-field">
                  <label htmlFor={nameId}>
                    Your name <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id={nameId}
                    name="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Full name"
                    value={formData.name}
                    onChange={handleChange}
                    minLength={2}
                    required
                  />
                </div>

                <div className="cp-field">
                  <label htmlFor={phoneId}>Phone number</label>
                  <input
                    id={phoneId}
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+91 9876543210"
                    value={formData.phone}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="cp-field-row">
                <div className="cp-field">
                  <label htmlFor={emailId}>
                    Email address <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id={emailId}
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="cp-field">
                  <label htmlFor={topicId}>Topic</label>
                  <select
                    id={topicId}
                    name="topic"
                    value={formData.topic}
                    onChange={handleChange}
                  >
                    <option value="patient-support">Patient support</option>
                    <option value="partner-store">Partner a medical store</option>
                    <option value="doctor-listing">Doctor listing or update</option>
                    <option value="general">General question</option>
                  </select>
                </div>
              </div>

              <div className="cp-field">
                <label htmlFor={messageId}>
                  Message <span aria-hidden="true">*</span>
                </label>
                <textarea
                  id={messageId}
                  name="message"
                  placeholder="Share your question, store details, or doctor schedule update…"
                  value={formData.message}
                  onChange={handleChange}
                  minLength={10}
                  required
                />
              </div>

              <div>
                <button type="submit" className="cp-btn cp-btn--primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Sending inquiry…' : 'Send inquiry'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </section>

      <section className="cp-section cp-section--surface" aria-labelledby="help-faq-heading">
        <div className="cp-container">
          <div className="cp-checklist-grid">
            <div>
              <p className="cp-kicker">Help center</p>
              <h2 id="help-faq-heading" className="cp-display-h2">
                Frequently asked questions
              </h2>
              <p className="cp-lead">
                Quick answers for patients, visiting specialists, and pharmacy owners.
              </p>
            </div>

            <div className="cp-accordion">
              {HELP_FAQS.map((item) => (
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
