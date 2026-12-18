import React, { useState, useEffect, useCallback, useId } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  CreditCard,
  CheckCircle2,
  Navigation,
  Ticket,
} from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import CountdownTimer from '../shared/CountdownTimer';
import LocationMapPicker from '../shared/LocationMapPicker';

const formatDayChip = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  return {
    weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
    day: d.toLocaleDateString('en-IN', { day: 'numeric' }),
    month: d.toLocaleDateString('en-IN', { month: 'short' }),
  };
};

export default function BookSlot() {
  useDocumentTitle('Book Appointment Slot');
  const { scheduleId } = useParams();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const toast = useToast();

  const [chamber, setChamber] = useState(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [slotInfo, setSlotInfo] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [patientForm, setPatientForm] = useState({
    patient_name: user?.name || '',
    patient_phone: user?.phone || '',
    patient_age: '',
    patient_gender: user?.gender || 'male',
    patient_notes: '',
  });

  const [holdData, setHoldData] = useState(null); // { appointment, paymentOrder }
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [confirmedAppt, setConfirmedAppt] = useState(null);

  const [loadingChamber, setLoadingChamber] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const pNameId = useId();
  const pPhoneId = useId();
  const pAgeId = useId();
  const pGenderId = useId();
  const pNotesId = useId();

  useEffect(() => {
    if (user) {
      setPatientForm((prev) => ({
        ...prev,
        patient_name: prev.patient_name || user.name || '',
        patient_phone: prev.patient_phone || user.phone || '',
        patient_gender: prev.patient_gender || user.gender || 'male',
      }));
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    setLoadingChamber(true);
    setError('');
    api
      .get(`/api/public/chambers/${scheduleId}`, { auth: false })
      .then((data) => {
        if (!active) return;
        setChamber(data);
        if (data?.upcoming_dates?.length > 0) {
          setSelectedDate(data.upcoming_dates[0].date);
        }
      })
      .catch((err) => {
        if (active) setError(err.message || 'Unable to load doctor schedule.');
      })
      .finally(() => {
        if (active) setLoadingChamber(false);
      });

    return () => {
      active = false;
    };
  }, [scheduleId]);

  const fetchSlots = useCallback(
    async (dateStr) => {
      if (!dateStr) return;
      setLoadingSlots(true);
      setSelectedSlot(null);
      try {
        const data = await api.get(
          `/api/public/chambers/${scheduleId}/slots?date=${encodeURIComponent(dateStr)}`,
          { auth: false }
        );
        setSlotInfo(data);
      } catch (err) {
        toast.error(err.message || 'Failed to load available time slots.');
        setSlotInfo(null);
      } finally {
        setLoadingSlots(false);
      }
    },
    [scheduleId, toast]
  );

  useEffect(() => {
    if (selectedDate) fetchSlots(selectedDate);
  }, [selectedDate, fetchSlots]);

  const handleHoldSlot = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.info('Please sign in as a patient to book a slot.');
      navigate('/login', { state: { from: `/book/${scheduleId}` } });
      return;
    }
    if (!selectedDate || !selectedSlot) {
      toast.error('Please pick a visiting date and an available time slot.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const data = await api.post('/api/bookings/hold', {
        schedule_id: Number(scheduleId),
        appointment_date: selectedDate,
        slot_start_time: selectedSlot.start_time,
        patient_name: patientForm.patient_name.trim(),
        patient_phone: patientForm.patient_phone.trim(),
        patient_age: patientForm.patient_age ? Number(patientForm.patient_age) : null,
        patient_gender: patientForm.patient_gender || '',
        patient_notes: patientForm.patient_notes.trim(),
      });
      setHoldData(data);
      toast.info('Slot reserved for 10 minutes. Complete payment to confirm.');
    } catch (err) {
      setError(err.message || 'Could not reserve slot.');
      if (err.status === 409) fetchSlots(selectedDate);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePayAndConfirm = async () => {
    if (!holdData?.appointment?.id) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await api.post(`/api/bookings/${holdData.appointment.id}/pay`, {
        payment_method: paymentMethod,
        razorpay_order_id: holdData.paymentOrder?.orderId,
      });
      setConfirmedAppt(res.appointment);
      toast.success(res.message || 'Payment confirmed and slot booked!');
    } catch (err) {
      setError(err.message || 'Payment verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingChamber) {
    return (
      <main id="main-content" className="cp-state-page">
        <div className="cp-state-card">
          <div className="cp-spinner" aria-hidden="true" />
          <p>Loading chamber schedule…</p>
        </div>
      </main>
    );
  }

  if (!chamber) {
    return (
      <main id="main-content" className="cp-state-page">
        <div className="cp-state-card">
          <h1>Schedule unavailable</h1>
          <p>{error || 'This specialist chamber could not be found.'}</p>
          <Link to="/specialists" className="cp-btn cp-btn--primary">
            Back to Specialists
          </Link>
        </div>
      </main>
    );
  }

  // Confirmed Pass View (Post-Payment: Token #, Countdown, Live Google Maps Directions!)
  if (confirmedAppt) {
    const startISO = `${confirmedAppt.appointment_date}T${confirmedAppt.slot_start_time}:00`;
    const endISO = `${confirmedAppt.appointment_date}T${confirmedAppt.slot_end_time}:00`;

    return (
      <main id="main-content" className="cp-section cp-section--tight">
        <div className="cp-container" style={{ maxWidth: '860px' }}>
          <div className="cp-pass-card">
            <div className="cp-pass-card__banner">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CheckCircle2 size={24} aria-hidden="true" />
                <div>
                  <h1 style={{ fontSize: '22px', margin: 0 }}>Appointment Confirmed</h1>
                  <p style={{ margin: '2px 0 0', fontSize: '13px', opacity: 0.9 }}>
                    Booking details have been sent to {confirmedAppt.pharmacy_name}
                  </p>
                </div>
              </div>
              <div className="cp-token-pill">
                <Ticket size={16} aria-hidden="true" />
                <span>Token #{confirmedAppt.token_number}</span>
              </div>
            </div>

            <div className="cp-pass-card__body">
              <div className="cp-pass-top-row">
                <div>
                  <p className="cp-mono" style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '4px' }}>
                    Booking Ref: {confirmedAppt.booking_code}
                  </p>
                  <h2 style={{ fontSize: '22px', marginBottom: '2px' }}>Dr. {confirmedAppt.doctor_name}</h2>
                  <p style={{ color: 'var(--primary)', fontWeight: 600, margin: 0 }}>
                    {confirmedAppt.specialization}
                  </p>
                </div>
                <CountdownTimer targetISO={startISO} endISO={endISO} status={confirmedAppt.status} />
              </div>

              <div className="cp-pass-grid">
                <div className="cp-pass-info-box">
                  <h3>Visit Slot</h3>
                  <p>
                    <Calendar size={15} aria-hidden="true" />{' '}
                    <strong>{confirmedAppt.appointment_date}</strong>
                  </p>
                  <p className="cp-mono">
                    <Clock size={15} aria-hidden="true" /> {confirmedAppt.slot_start_time} –{' '}
                    {confirmedAppt.slot_end_time}
                  </p>
                  <p>
                    Patient: <strong>{confirmedAppt.patient_name}</strong>
                  </p>
                </div>

                <div className="cp-pass-info-box">
                  <h3>Payment Breakdown</h3>
                  <p>
                    Total Consultation Fee:{' '}
                    <strong className="cp-mono">₹{confirmedAppt.consultation_fee_snapshot}</strong>
                  </p>
                  <p style={{ color: 'var(--store)' }}>
                    Paid Online (Booking Fee):{' '}
                    <strong className="cp-mono">₹{confirmedAppt.booking_fee_paid}</strong>
                  </p>
                  <p>
                    Balance Due at Pharmacy:{' '}
                    <strong className="cp-mono">₹{confirmedAppt.due_at_pharmacy}</strong>
                  </p>
                </div>
              </div>

              <div className="cp-pass-location">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginBottom: '12px' }}>
                  <div>
                    <h3 style={{ margin: '0 0 4px', fontSize: '16px' }}>{confirmedAppt.pharmacy_name}</h3>
                    <p style={{ margin: 0, fontSize: '14px', color: 'var(--ink-secondary)' }}>
                      <MapPin size={14} aria-hidden="true" /> {confirmedAppt.pharmacy_address}
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {confirmedAppt.directions_url && (
                      <a
                        href={confirmedAppt.directions_url}
                        target="_blank"
                        rel="noreferrer"
                        className="cp-btn cp-btn--primary cp-btn--sm"
                      >
                        <Navigation size={15} aria-hidden="true" />
                        <span>Get Directions</span>
                      </a>
                    )}
                    {confirmedAppt.pharmacy_phone && (
                      <a
                        href={`tel:${confirmedAppt.pharmacy_phone.replace(/\s+/g, '')}`}
                        className="cp-btn cp-btn--secondary cp-btn--sm"
                      >
                        <Phone size={15} aria-hidden="true" />
                        <span>Call Store</span>
                      </a>
                    )}
                  </div>
                </div>

                <LocationMapPicker
                  latitude={confirmedAppt.latitude}
                  longitude={confirmedAppt.longitude}
                  editable={false}
                  height="220px"
                  label={confirmedAppt.pharmacy_name}
                />
              </div>

              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '20px' }}>
                <Link to="/dashboard" className="cp-btn cp-btn--primary">
                  Open My Dashboard
                </Link>
                <Link to="/specialists" className="cp-btn cp-btn--secondary">
                  Browse More Specialists
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content">
      <section className="cp-page-banner" style={{ paddingBlock: '32px 24px' }}>
        <div className="cp-container">
          <Link to="/specialists" className="cp-btn cp-btn--ghost cp-btn--sm" style={{ marginBottom: '12px', paddingInlineStart: 0 }}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to Specialists</span>
          </Link>
          <div className="cp-page-banner__grid">
            <div>
              <h1 style={{ fontSize: 'clamp(28px, 3.5vw, 38px)' }}>Dr. {chamber.doctor_name}</h1>
              <p className="cp-lead">
                {chamber.specialization} · {chamber.qualification} · {chamber.pharmacy_name}
              </p>
            </div>
            <div className="cp-page-banner__meta">
              <div className="cp-mini-stat">
                <span className="cp-mini-stat__num">₹{chamber.consultation_fee}</span>
                <span className="cp-mini-stat__label">Consultation fee</span>
              </div>
              <div className="cp-mini-stat">
                <span className="cp-mini-stat__num" style={{ color: 'var(--store)' }}>
                  ₹{chamber.booking_fee}
                </span>
                <span className="cp-mini-stat__label">Online booking fee</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="cp-section cp-section--tight">
        <div className="cp-container cp-booking-layout">
          {/* Left: Slot Selection OR Payment Step */}
          <div>
            {error && (
              <div role="alert" className="cp-alert cp-alert--error">
                {error}
              </div>
            )}

            {!holdData ? (
              <form className="cp-card" onSubmit={handleHoldSlot} style={{ display: 'grid', gap: '24px' }}>
                {/* Step 1: Date */}
                <div>
                  <h2 style={{ fontSize: '17px', marginBottom: '12px' }}>1. Choose visiting date</h2>
                  {chamber.upcoming_dates?.length > 0 ? (
                    <div className="cp-date-strip" role="group" aria-label="Available visiting dates">
                      {chamber.upcoming_dates.slice(0, 12).map((d) => {
                        const fmt = formatDayChip(d.date);
                        const active = selectedDate === d.date;
                        return (
                          <button
                            key={d.date}
                            type="button"
                            className={`cp-date-chip ${active ? 'cp-date-chip--active' : ''}`}
                            aria-pressed={active}
                            onClick={() => setSelectedDate(d.date)}
                          >
                            <span className="cp-date-chip__wk">{fmt.weekday}</span>
                            <strong className="cp-date-chip__day">{fmt.day}</strong>
                            <span className="cp-date-chip__mo">{fmt.month}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="cp-muted">No upcoming visiting dates configured by the pharmacy.</p>
                  )}
                </div>

                {/* Step 2: Time Slots */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                    <h2 style={{ fontSize: '17px', margin: 0 }}>2. Select time slot</h2>
                    {slotInfo?.time_range && (
                      <span className="cp-mono" style={{ fontSize: '12px', color: 'var(--primary)' }}>
                        {slotInfo.time_range}
                      </span>
                    )}
                  </div>

                  {loadingSlots ? (
                    <p className="cp-muted">Checking open slots…</p>
                  ) : slotInfo?.slots?.length > 0 ? (
                    <div className="cp-slot-grid" role="group" aria-label="Available time slots">
                      {slotInfo.slots.map((slot) => {
                        const active = selectedSlot?.start_time === slot.start_time;
                        return (
                          <button
                            key={slot.start_time}
                            type="button"
                            disabled={!slot.available}
                            aria-pressed={active}
                            className={`cp-slot-btn ${active ? 'cp-slot-btn--active' : ''}`}
                            onClick={() => setSelectedSlot(slot)}
                          >
                            <span className="cp-mono">{slot.start_time}</span>
                            <small>
                              {slot.available
                                ? `Token #${slot.token_preview}`
                                : slot.reason === 'past'
                                  ? 'Passed'
                                  : 'Booked'}
                            </small>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="cp-muted">No bookable slots available for the selected date.</p>
                  )}
                </div>

                {/* Step 3: Patient Details */}
                <div>
                  <h2 style={{ fontSize: '17px', marginBottom: '12px' }}>3. Patient details</h2>
                  <div className="cp-field-row" style={{ marginBottom: '12px' }}>
                    <div className="cp-field">
                      <label htmlFor={pNameId}>Patient full name *</label>
                      <input
                        id={pNameId}
                        type="text"
                        value={patientForm.patient_name}
                        onChange={(e) =>
                          setPatientForm((p) => ({ ...p, patient_name: e.target.value }))
                        }
                        required
                      />
                    </div>
                    <div className="cp-field">
                      <label htmlFor={pPhoneId}>Phone number *</label>
                      <input
                        id={pPhoneId}
                        type="tel"
                        value={patientForm.patient_phone}
                        onChange={(e) =>
                          setPatientForm((p) => ({ ...p, patient_phone: e.target.value }))
                        }
                        required
                      />
                    </div>
                  </div>

                  <div className="cp-field-row" style={{ marginBottom: '12px' }}>
                    <div className="cp-field">
                      <label htmlFor={pAgeId}>Age (years)</label>
                      <input
                        id={pAgeId}
                        type="number"
                        min="0"
                        max="120"
                        placeholder="e.g. 34"
                        value={patientForm.patient_age}
                        onChange={(e) =>
                          setPatientForm((p) => ({ ...p, patient_age: e.target.value }))
                        }
                      />
                    </div>
                    <div className="cp-field">
                      <label htmlFor={pGenderId}>Gender</label>
                      <select
                        id={pGenderId}
                        value={patientForm.patient_gender}
                        onChange={(e) =>
                          setPatientForm((p) => ({ ...p, patient_gender: e.target.value }))
                        }
                      >
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>

                  <div className="cp-field">
                    <label htmlFor={pNotesId}>Disease / Symptoms (optional)</label>
                    <textarea
                      id={pNotesId}
                      placeholder="Briefly mention symptoms or reason for consultation…"
                      value={patientForm.patient_notes}
                      onChange={(e) =>
                        setPatientForm((p) => ({ ...p, patient_notes: e.target.value }))
                      }
                    />
                  </div>
                </div>

                {!isAuthenticated ? (
                  <div className="cp-alert cp-alert--info" style={{ marginBottom: 0 }}>
                    <span>Please sign in to lock your slot and complete booking payment.</span>
                    <Link
                      to="/login"
                      state={{ from: `/book/${scheduleId}` }}
                      className="cp-btn cp-btn--primary cp-btn--sm"
                    >
                      Sign in to continue
                    </Link>
                  </div>
                ) : (
                  <button
                    type="submit"
                    className="cp-btn cp-btn--primary"
                    disabled={submitting || !selectedSlot}
                  >
                    {submitting
                      ? 'Reserving slot…'
                      : `Reserve Slot & Pay ₹${chamber.booking_fee}`}
                  </button>
                )}
              </form>
            ) : (
              /* Payment Checkout Step */
              <div className="cp-card" style={{ display: 'grid', gap: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <h2 style={{ fontSize: '20px', margin: '0 0 4px' }}>Complete Booking Payment</h2>
                    <p className="cp-muted" style={{ margin: 0 }}>
                      Ref: <strong className="cp-mono">{holdData.appointment.booking_code}</strong> ·{' '}
                      {holdData.appointment.appointment_date} ({holdData.appointment.slot_label})
                    </p>
                  </div>
                  {holdData.appointment.hold_expires_at && (
                    <CountdownTimer targetISO={holdData.appointment.hold_expires_at} compact />
                  )}
                </div>

                <div className="cp-alert cp-alert--info" style={{ margin: 0 }}>
                  <ShieldCheck size={18} aria-hidden="true" />
                  <span>
                    {holdData.paymentOrder?.gateway === 'razorpay'
                      ? 'Razorpay live checkout enabled.'
                      : 'Demo Test Checkout (localhost mode) — instant simulated INR verification. Add Razorpay keys in server/.env anytime for live payments.'}
                  </span>
                </div>

                <div>
                  <p style={{ fontWeight: 600, marginBottom: '10px', fontSize: '14px' }}>
                    Select payment method
                  </p>
                  <div className="cp-pay-methods">
                    {[
                      { id: 'upi', label: 'UPI (GPay / PhonePe / Paytm)' },
                      { id: 'card', label: 'Debit / Credit Card' },
                      { id: 'netbanking', label: 'Net Banking' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`cp-pay-method-btn ${
                          paymentMethod === m.id ? 'cp-pay-method-btn--active' : ''
                        }`}
                        aria-pressed={paymentMethod === m.id}
                        onClick={() => setPaymentMethod(m.id)}
                      >
                        <CreditCard size={16} aria-hidden="true" />
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="cp-fee-breakdown">
                  <div>
                    <span>Total consultation fee</span>
                    <span className="cp-mono">₹{holdData.appointment.consultation_fee_snapshot}</span>
                  </div>
                  <div>
                    <span>Payable at pharmacy counter</span>
                    <span className="cp-mono">₹{holdData.appointment.due_at_pharmacy}</span>
                  </div>
                  <div className="cp-fee-breakdown__total">
                    <strong>Booking fee due now</strong>
                    <strong className="cp-mono">₹{holdData.appointment.booking_fee}</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="cp-btn cp-btn--primary"
                    onClick={handlePayAndConfirm}
                    disabled={submitting}
                  >
                    {submitting
                      ? 'Verifying payment…'
                      : `Pay ₹${holdData.appointment.booking_fee} & Confirm Slot`}
                  </button>
                  <button
                    type="button"
                    className="cp-btn cp-btn--secondary"
                    onClick={() => setHoldData(null)}
                    disabled={submitting}
                  >
                    Change slot
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right Summary Card */}
          <aside className="cp-card" style={{ display: 'grid', gap: '16px', alignSelf: 'start' }}>
            <div>
              <h2 style={{ fontSize: '17px', marginBottom: '4px' }}>Chamber Summary</h2>
              <p className="cp-muted" style={{ margin: 0 }}>
                {chamber.pharmacy_name}
              </p>
            </div>

            <ul className="cp-doctor-card__meta" style={{ marginTop: 0 }}>
              <li>
                <MapPin size={16} aria-hidden="true" />
                <span>{chamber.pharmacy_address}</span>
              </li>
              <li>
                <Clock size={16} aria-hidden="true" />
                <span className="cp-mono" style={{ fontSize: '12.5px' }}>
                  {chamber.available_days}
                </span>
              </li>
              {chamber.pharmacy_phone && (
                <li>
                  <Phone size={16} aria-hidden="true" />
                  <span className="cp-mono" style={{ fontSize: '12.5px' }}>
                    {chamber.pharmacy_phone}
                  </span>
                </li>
              )}
            </ul>

            {chamber.disease_expertise?.length > 0 && (
              <div>
                <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--muted)', marginBottom: '6px' }}>
                  Treats
                </p>
                <div className="cp-tag-list">
                  {chamber.disease_expertise.map((d) => (
                    <span key={d} className="cp-tag">
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <LocationMapPicker
              latitude={chamber.latitude}
              longitude={chamber.longitude}
              editable={false}
              height="180px"
              label={chamber.pharmacy_name}
            />
          </aside>
        </div>
      </section>
    </main>
  );
}
