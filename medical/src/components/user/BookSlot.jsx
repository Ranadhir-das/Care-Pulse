import React, { useState, useEffect, useCallback, useId } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  MapPin,
  Navigation,
  Phone,
  Ticket,
  Star,
  CheckCircle2,
  ArrowLeft,
  CreditCard,
  Building2,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import CountdownTimer from '../shared/CountdownTimer';
import LocationMapPicker from '../shared/LocationMapPicker';

export default function BookSlot() {
  const { doctorId } = useParams();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [doctor, setDoctor] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [slotInfo, setSlotInfo] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [patientName, setPatientName] = useState(user?.name || '');
  const [patientPhone, setPatientPhone] = useState(user?.phone || '');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState(user?.gender || 'male');
  const [symptomsNote, setSymptomsNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedAppt, setConfirmedAppt] = useState(null);

  const nameId = useId();
  const phoneId = useId();
  const ageId = useId();
  const genderId = useId();
  const notesId = useId();

  useDocumentTitle(doctor ? `Book Dr. ${doctor.name}` : 'Book Appointment Slot');

  useEffect(() => {
    if (user) {
      setPatientName((prev) => prev || user.name || '');
      setPatientPhone((prev) => prev || user.phone || '');
      if (user.gender) setPatientGender(user.gender);
    }
  }, [user]);

  useEffect(() => {
    setLoadingDoc(true);
    api
      .get(`/api/discover/doctors/${doctorId}`, { auth: false })
      .then((res) => {
        setDoctor(res);
        if (res?.upcoming_dates?.length > 0) {
          setSelectedDate(res.upcoming_dates[0].date);
        }
      })
      .catch((err) => toast.error(err.message || 'Doctor schedule not found.'))
      .finally(() => setLoadingDoc(false));
  }, [doctorId, toast]);

  const loadSlots = useCallback(async () => {
    if (!selectedDate) return;
    setLoadingSlots(true);
    setSelectedSlot(null);
    try {
      const res = await api.get(
        `/api/discover/doctors/${doctorId}/slots?date=${encodeURIComponent(selectedDate)}`,
        { auth: false }
      );
      setSlotInfo(res);
    } catch (err) {
      toast.error(err.message || 'Unable to load available time slots.');
    } finally {
      setLoadingSlots(false);
    }
  }, [doctorId, selectedDate, toast]);

  useEffect(() => {
    loadSlots();
  }, [loadSlots]);

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.info('Please sign in to confirm your slot booking.');
      navigate('/login', { state: { from: `/book/${doctorId}` } });
      return;
    }
    if (!selectedSlot) {
      toast.error('Select an available time slot first.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/api/appointments/book', {
        doctor_id: Number(doctorId),
        appointment_date: selectedDate,
        slot_start_time: selectedSlot.start_time,
        patient_name: patientName.trim(),
        patient_phone: patientPhone.trim(),
        patient_age: patientAge ? Number(patientAge) : null,
        patient_gender: patientGender,
        symptoms_note: symptomsNote.trim(),
        payment_method: paymentMethod,
      });
      setConfirmedAppt(res.appointment);
      toast.success(res.message || 'Appointment confirmed!');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast.error(err.message || 'Booking failed. Please try another slot.');
      loadSlots();
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingDoc) {
    return (
      <main id="main-content" className="cp-state-page" aria-busy="true">
        <div className="cp-state-card">
          <div className="cp-spinner" aria-hidden="true" />
          <p>Loading doctor schedule…</p>
        </div>
      </main>
    );
  }

  if (!doctor) {
    return (
      <main id="main-content" className="cp-state-page">
        <div className="cp-state-card">
          <h1>Doctor schedule unavailable</h1>
          <Link to="/doctors" className="cp-btn cp-btn--primary">
            Back to Doctor Directory
          </Link>
        </div>
      </main>
    );
  }

  // Confirmed Live Appointment Pass Screen
  if (confirmedAppt) {
    return (
      <main id="main-content" className="cp-section cp-section--tight">
        <div className="cp-container" style={{ maxWidth: '860px' }}>
          <div className="cp-pass-card">
            <div className="cp-pass-card__banner">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <CheckCircle2 size={20} aria-hidden="true" />
                  <span style={{ fontWeight: 700, fontSize: '14px' }}>Appointment Confirmed</span>
                </div>
                <h1 style={{ fontSize: '24px', margin: 0, color: '#fff' }}>
                  Dr. {confirmedAppt.doctor_name}
                </h1>
                <p style={{ opacity: 0.9, fontSize: '13.5px' }}>
                  {confirmedAppt.specialization} · {confirmedAppt.clinic_name} ({confirmedAppt.room_label})
                </p>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                <span className="cp-token-pill">
                  <Ticket size={14} aria-hidden="true" /> Token #{confirmedAppt.token_number}
                </span>
                <span className="cp-mono" style={{ fontSize: '12px', color: '#dbeafe' }}>
                  {confirmedAppt.booking_code}
                </span>
              </div>
            </div>

            <div className="cp-pass-card__body">
              <div className="cp-pass-top-row">
                <CountdownTimer
                  targetISO={`${confirmedAppt.appointment_date}T${confirmedAppt.slot_start_time}:00`}
                  endISO={`${confirmedAppt.appointment_date}T${confirmedAppt.slot_end_time}:00`}
                  status={confirmedAppt.status}
                />
                <span className="cp-badge cp-badge--success">
                  Clinic &amp; Admin Notified Automatically
                </span>
              </div>

              <div className="cp-pass-grid">
                <div className="cp-pass-info-box">
                  <span>Date &amp; Slot</span>
                  <strong>{confirmedAppt.appointment_date}</strong>
                  <strong className="cp-mono">{confirmedAppt.slot_label}</strong>
                </div>
                <div className="cp-pass-info-box">
                  <span>Patient</span>
                  <strong>{confirmedAppt.patient_name}</strong>
                  <span>{confirmedAppt.patient_phone}</span>
                </div>
                <div className="cp-pass-info-box">
                  <span>Fee Breakdown</span>
                  <strong className="cp-mono" style={{ color: 'var(--store)' }}>
                    Paid Online: ₹{confirmedAppt.booking_fee_paid}
                  </strong>
                  <span className="cp-mono">Due at Clinic: ₹{confirmedAppt.due_at_clinic}</span>
                </div>
              </div>

              <div className="cp-pass-location">
                <div>
                  <strong>{confirmedAppt.clinic_name}</strong> ({confirmedAppt.room_label})
                  <div className="cp-cell-sub">{confirmedAppt.clinic_address}</div>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {confirmedAppt.directions_url && (
                    <a
                      href={confirmedAppt.directions_url}
                      target="_blank"
                      rel="noreferrer"
                      className="cp-btn cp-btn--primary cp-btn--sm"
                    >
                      <Navigation size={14} aria-hidden="true" />
                      <span>Open Distance Route</span>
                    </a>
                  )}
                  {confirmedAppt.clinic_phone && (
                    <a
                      href={`tel:${confirmedAppt.clinic_phone.replace(/\s+/g, '')}`}
                      className="cp-btn cp-btn--secondary cp-btn--sm"
                    >
                      <Phone size={14} aria-hidden="true" />
                      <span>Call Clinic</span>
                    </a>
                  )}
                </div>
              </div>

              {confirmedAppt.latitude && confirmedAppt.longitude && (
                <LocationMapPicker
                  latitude={confirmedAppt.latitude}
                  longitude={confirmedAppt.longitude}
                  editable={false}
                  height="220px"
                  label={confirmedAppt.clinic_name}
                />
              )}

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <Link to="/dashboard" className="cp-btn cp-btn--primary">
                  Open My Patient Dashboard
                </Link>
                <Link to="/doctors" className="cp-btn cp-btn--secondary">
                  Book Another Doctor
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" className="cp-section cp-section--tight">
      <div className="cp-container">
        <Link to="/doctors" className="cp-link-btn" style={{ marginBottom: '16px' }}>
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Back to all doctors</span>
        </Link>

        <div className="cp-booking-layout">
          {/* Left: Slot Selection + Patient Form */}
          <div style={{ display: 'grid', gap: '20px' }}>
            <section className="cp-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <div className="cp-row-title-line" style={{ marginBottom: '6px' }}>
                    <span className="cp-rating-pill">
                      <Star size={12} fill="currentColor" aria-hidden="true" />
                      <span>{doctor.rating_avg > 0 ? doctor.rating_avg.toFixed(1) : 'New'}</span>
                      {doctor.rating_count > 0 && <small>({doctor.rating_count} reviews)</small>}
                    </span>
                    <span className="cp-badge cp-badge--info">{doctor.specialization}</span>
                    <span className="cp-room-tag">{doctor.room_label}</span>
                  </div>
                  <h1 style={{ fontSize: '24px', margin: '0 0 4px' }}>Dr. {doctor.name}</h1>
                  <p className="cp-muted" style={{ margin: 0 }}>
                    {doctor.qualification} · {doctor.experience_years} yrs experience
                  </p>
                </div>
                <div style={{ textAlign: 'end' }}>
                  <div className="cp-mono" style={{ fontSize: '24px', fontWeight: 700, color: 'var(--primary)' }}>
                    ₹{doctor.consultation_fee}
                  </div>
                  <span className="cp-cell-sub">Book online for ₹{doctor.booking_fee}</span>
                </div>
              </div>
            </section>

            {/* Step 1: Date & Time Slot */}
            <section className="cp-card">
              <h2 style={{ fontSize: '16px', marginBottom: '12px' }}>
                1. Choose Visit Date &amp; Time Slot
              </h2>

              <div className="cp-date-strip" role="group" aria-label="Select visiting date">
                {(doctor.upcoming_dates || []).slice(0, 12).map((d) => {
                  const dt = new Date(`${d.date}T00:00:00`);
                  const active = selectedDate === d.date;
                  return (
                    <button
                      key={d.date}
                      type="button"
                      className={`cp-date-chip ${active ? 'cp-date-chip--active' : ''}`}
                      onClick={() => setSelectedDate(d.date)}
                      aria-pressed={active}
                    >
                      <span className="cp-date-chip__wk">{d.weekday}</span>
                      <span className="cp-date-chip__day">{dt.getDate()}</span>
                      <span className="cp-date-chip__mo">
                        {dt.toLocaleDateString('en-IN', { month: 'short' })}
                      </span>
                    </button>
                  );
                })}
              </div>

              {loadingSlots ? (
                <p className="cp-muted" style={{ marginTop: '12px' }}>Loading live slot availability…</p>
              ) : slotInfo?.slots?.length > 0 ? (
                <div className="cp-slot-grid">
                  {slotInfo.slots.map((slot) => {
                    const active = selectedSlot?.start_time === slot.start_time;
                    return (
                      <button
                        key={slot.start_time}
                        type="button"
                        className={`cp-slot-btn ${active ? 'cp-slot-btn--active' : ''}`}
                        disabled={!slot.available}
                        onClick={() => setSelectedSlot(slot)}
                        aria-pressed={active}
                      >
                        <span>{slot.label.split(' – ')[0]}</span>
                        <small>{slot.available ? `Token #${slot.token_preview}` : slot.reason}</small>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="cp-muted" style={{ marginTop: '12px' }}>
                  No available slots on this date. Pick another date above.
                </p>
              )}
            </section>

            {/* Step 2: Patient Details & Instant Payment */}
            <section className="cp-card">
              <h2 style={{ fontSize: '16px', marginBottom: '12px' }}>
                2. Patient Details &amp; Booking Confirmation
              </h2>
              <form onSubmit={handleConfirmBooking} style={{ display: 'grid', gap: '14px' }}>
                <div className="cp-field-row">
                  <div className="cp-field">
                    <label htmlFor={nameId}>Patient Name *</label>
                    <input
                      id={nameId}
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="cp-field">
                    <label htmlFor={phoneId}>WhatsApp / Phone Number *</label>
                    <input
                      id={phoneId}
                      type="tel"
                      placeholder="+91 9876543210"
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="cp-field-row">
                  <div className="cp-field">
                    <label htmlFor={ageId}>Age (Years)</label>
                    <input
                      id={ageId}
                      type="number"
                      min="0"
                      max="120"
                      value={patientAge}
                      onChange={(e) => setPatientAge(e.target.value)}
                    />
                  </div>
                  <div className="cp-field">
                    <label htmlFor={genderId}>Gender</label>
                    <select
                      id={genderId}
                      value={patientGender}
                      onChange={(e) => setPatientGender(e.target.value)}
                    >
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                </div>

                <div className="cp-field">
                  <label htmlFor={notesId}>Symptoms / Reason for Visit</label>
                  <textarea
                    id={notesId}
                    rows={2}
                    placeholder="Briefly describe symptoms or medicines you are taking…"
                    value={symptomsNote}
                    onChange={(e) => setSymptomsNote(e.target.value)}
                  />
                </div>

                <div>
                  <span style={{ fontSize: '13.5px', fontWeight: 600 }}>Booking Fee Payment Mode</span>
                  <div className="cp-pay-methods" role="group" aria-label="Select payment mode">
                    {[
                      { id: 'upi', label: 'UPI (Demo)' },
                      { id: 'card', label: 'Card (Demo)' },
                      { id: 'netbanking', label: 'NetBanking' },
                      { id: 'counter', label: 'Pay at Clinic' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`cp-pay-method-btn ${paymentMethod === m.id ? 'cp-pay-method-btn--active' : ''}`}
                        aria-pressed={paymentMethod === m.id}
                        onClick={() => setPaymentMethod(m.id)}
                      >
                        <CreditCard size={14} aria-hidden="true" />
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="cp-btn cp-btn--primary cp-btn--full"
                  disabled={submitting || !selectedSlot}
                >
                  {submitting
                    ? 'Confirming slot…'
                    : selectedSlot
                      ? `Confirm Slot (${selectedSlot.label.split(' – ')[0]}) · Pay ₹${doctor.booking_fee}`
                      : 'Select a Time Slot Above'}
                </button>
              </form>
            </section>
          </div>

          {/* Right: Clinic Location, Fee Summary & Verified Patient Reviews */}
          <aside style={{ display: 'grid', gap: '18px' }}>
            <section className="cp-card">
              <h2 style={{ fontSize: '16px', marginBottom: '12px' }}>Fee Summary</h2>
              <div className="cp-fee-breakdown">
                <div>
                  <span>Total Consultation Fee</span>
                  <strong className="cp-mono">₹{doctor.consultation_fee}</strong>
                </div>
                <div>
                  <span>Booking Fee Now</span>
                  <strong className="cp-mono" style={{ color: 'var(--primary)' }}>
                    ₹{doctor.booking_fee}
                  </strong>
                </div>
                <div className="cp-fee-breakdown__total">
                  <span>Balance Due at Clinic</span>
                  <span className="cp-mono">₹{doctor.due_at_clinic}</span>
                </div>
              </div>
            </section>

            <section className="cp-card">
              <h2 style={{ fontSize: '16px', marginBottom: '10px' }}>Clinic Location &amp; Route</h2>
              <p style={{ margin: '0 0 6px', fontWeight: 600 }}>
                <Building2 size={14} aria-hidden="true" /> {doctor.clinic_name} ({doctor.room_label})
              </p>
              <p className="cp-muted" style={{ fontSize: '13.5px', marginBottom: '12px' }}>
                <MapPin size={14} aria-hidden="true" /> {doctor.clinic_address}
              </p>
              {doctor.latitude && doctor.longitude && (
                <LocationMapPicker
                  latitude={doctor.latitude}
                  longitude={doctor.longitude}
                  editable={false}
                  height="190px"
                  label={doctor.clinic_name}
                />
              )}
              {doctor.directions_url && (
                <a
                  href={doctor.directions_url}
                  target="_blank"
                  rel="noreferrer"
                  className="cp-btn cp-btn--secondary cp-btn--sm cp-btn--full"
                  style={{ marginTop: '12px' }}
                >
                  <Navigation size={14} aria-hidden="true" />
                  <span>Preview Route in Google Maps</span>
                </a>
              )}
            </section>

            <section className="cp-card">
              <h2 style={{ fontSize: '16px', marginBottom: '12px' }}>
                Patient Reviews ({doctor.rating_count})
              </h2>
              {doctor.reviews?.length > 0 ? (
                <ul className="cp-clean-list">
                  {doctor.reviews.map((rev) => (
                    <li key={rev.id} className="cp-clean-list__row cp-clean-list__row--stackable">
                      <div className="cp-clean-list__row-top">
                        <strong>{rev.patient_name}</strong>
                        <span className="cp-rating-pill">
                          <Star size={11} fill="currentColor" aria-hidden="true" /> {rev.rating}.0
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="cp-muted" style={{ margin: '4px 0 0', fontSize: '13px' }}>
                          “{rev.comment}”
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="cp-muted" style={{ margin: 0, fontSize: '13.5px' }}>
                  Verified patient reviews appear here after consultations.
                </p>
              )}
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
