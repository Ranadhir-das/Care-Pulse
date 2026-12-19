import React, { useState, useEffect, useCallback, useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Trash2,
  FileDown,
  Printer,
  MessageCircle,
  Stethoscope,
  CalendarClock,
} from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  downloadPrescriptionPdf,
  printPrescriptionPdf,
  buildWhatsAppPrescriptionUrl,
} from '../../utils/pdfPrescription';

const EMPTY_MED = {
  name: '',
  dosage: '',
  frequency: '1-0-1',
  duration: '5 days',
  timing: 'After food',
};

const addDaysISO = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

export default function ClinicPrescriptions() {
  useDocumentTitle('Prescription Desk (PDF & WhatsApp)');
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [bookings, setBookings] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedId, setSelectedId] = useState(searchParams.get('appointmentId') || '');

  const [vitals, setVitals] = useState({ bp: '', pulse: '', temp: '', weight: '', spo2: '' });
  const [symptoms, setSymptoms] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [medications, setMedications] = useState([{ ...EMPTY_MED }]);
  const [labTests, setLabTests] = useState('');
  const [advice, setAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpNote, setFollowUpNote] = useState('');

  const [lastSavedRx, setLastSavedRx] = useState(null);
  const [saving, setSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const captionId = useId();

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [bData, rxData] = await Promise.all([
        api.get('/api/clinic/bookings'),
        api.get('/api/clinic/prescriptions'),
      ]);
      setBookings(
        (Array.isArray(bData) ? bData : []).filter((b) =>
          ['confirmed', 'checked_in', 'completed'].includes(b.status)
        )
      );
      setPrescriptions(Array.isArray(rxData) ? rxData : []);
    } catch (err) {
      toast.error(err.message || 'Could not load prescription desk.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Prefill if editing an existing prescription
  useEffect(() => {
    if (!selectedId) return;
    const existing = prescriptions.find((r) => String(r.appointment_id) === String(selectedId));
    if (existing) {
      setVitals({
        bp: existing.vitals?.bp || '',
        pulse: existing.vitals?.pulse || '',
        temp: existing.vitals?.temp || '',
        weight: existing.vitals?.weight || '',
        spo2: existing.vitals?.spo2 || '',
      });
      setSymptoms(existing.symptoms || '');
      setDiagnosis(existing.diagnosis || '');
      setMedications(
        Array.isArray(existing.medications) && existing.medications.length > 0
          ? existing.medications
          : [{ ...EMPTY_MED }]
      );
      setLabTests(existing.lab_tests || '');
      setAdvice(existing.advice || '');
      setFollowUpDate(existing.follow_up_date || '');
      setFollowUpNote(existing.follow_up_note || '');
      setLastSavedRx(existing);
    } else {
      const booking = bookings.find((b) => String(b.id) === String(selectedId));
      setVitals({ bp: '', pulse: '', temp: '', weight: '', spo2: '' });
      setSymptoms(booking?.symptoms_note || '');
      setDiagnosis('');
      setMedications([{ ...EMPTY_MED }]);
      setLabTests('');
      setAdvice('');
      setFollowUpDate('');
      setFollowUpNote('');
      setLastSavedRx(null);
    }
  }, [selectedId, prescriptions, bookings]);

  const selectedBooking = bookings.find((b) => String(b.id) === String(selectedId));

  const updateMed = (index, field, val) => {
    setMedications((prev) => prev.map((m, i) => (i === index ? { ...m, [field]: val } : m)));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedId) {
      toast.error('Select a patient appointment first.');
      return;
    }
    const cleanMeds = medications.filter((m) => m.name.trim());
    if (cleanMeds.length === 0) {
      toast.error('Add at least one medicine.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post('/api/clinic/prescriptions', {
        appointment_id: Number(selectedId),
        vitals,
        symptoms: symptoms.trim(),
        diagnosis: diagnosis.trim(),
        medications: cleanMeds,
        lab_tests: labTests.trim(),
        advice: advice.trim(),
        follow_up_date: followUpDate || null,
        follow_up_note: followUpNote.trim() || null,
      });
      setLastSavedRx(res.prescription);
      toast.success(res.message || 'Prescription saved & sent to patient dashboard!');
      await loadData();
    } catch (err) {
      toast.error(err.message || 'Could not save prescription.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Prescription <span className="cp-accent-store">Desk (PDF &amp; WhatsApp)</span>
          </h1>
          <p className="cp-page-subtitle">
            Create branded PDF prescriptions, print or send directly to patient WhatsApp, and schedule follow-up reminders.
          </p>
        </div>
      </header>

      <section className="cp-card">
        <form onSubmit={handleSave} style={{ display: 'grid', gap: '18px' }}>
          <div className="cp-field">
            <label htmlFor="rx-appt">Select Consulted Patient Appointment *</label>
            <select
              id="rx-appt"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              required
            >
              <option value="">Choose a patient booking…</option>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  Token #{b.token_number} · {b.patient_name} ({b.patient_phone}) — Dr. {b.doctor_name} [{b.appointment_date}]
                  {b.rx_number ? ` (Issued: ${b.rx_number})` : ''}
                </option>
              ))}
            </select>
          </div>

          {selectedBooking && (
            <div className="cp-rx-autofill-banner">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, color: 'var(--primary)' }}>
                  <Stethoscope size={15} aria-hidden="true" />
                  <span>
                    Auto-filled: Dr. {selectedBooking.doctor_name} ({selectedBooking.doctor_specialization}) · {selectedBooking.room_label}
                  </span>
                </div>
                <span className="cp-cell-sub">
                  Patient: {selectedBooking.patient_name} · WhatsApp/Phone: {selectedBooking.patient_phone} · Ref: {selectedBooking.booking_code}
                </span>
              </div>
              <span className="cp-badge cp-badge--success">Clinic Custom PDF Letterhead</span>
            </div>
          )}

          {/* Vitals */}
          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor="v-bp">BP</label>
              <input id="v-bp" placeholder="120/80" value={vitals.bp} onChange={(e) => setVitals((p) => ({ ...p, bp: e.target.value }))} />
            </div>
            <div className="cp-field">
              <label htmlFor="v-pulse">Pulse</label>
              <input id="v-pulse" placeholder="76 bpm" value={vitals.pulse} onChange={(e) => setVitals((p) => ({ ...p, pulse: e.target.value }))} />
            </div>
            <div className="cp-field">
              <label htmlFor="v-temp">Temp</label>
              <input id="v-temp" placeholder="98.6 F" value={vitals.temp} onChange={(e) => setVitals((p) => ({ ...p, temp: e.target.value }))} />
            </div>
            <div className="cp-field">
              <label htmlFor="v-wt">Weight</label>
              <input id="v-wt" placeholder="68 kg" value={vitals.weight} onChange={(e) => setVitals((p) => ({ ...p, weight: e.target.value }))} />
            </div>
            <div className="cp-field">
              <label htmlFor="v-spo2">SpO2</label>
              <input id="v-spo2" placeholder="99%" value={vitals.spo2} onChange={(e) => setVitals((p) => ({ ...p, spo2: e.target.value }))} />
            </div>
          </div>

          <div className="cp-field-row">
            <div className="cp-field">
              <label htmlFor="rx-sym">Symptoms / Chief Complaints</label>
              <textarea id="rx-sym" rows={2} value={symptoms} onChange={(e) => setSymptoms(e.target.value)} />
            </div>
            <div className="cp-field">
              <label htmlFor="rx-diag">Clinical Diagnosis *</label>
              <textarea id="rx-diag" rows={2} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} required />
            </div>
          </div>

          {/* Medicines */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ fontWeight: 600, fontSize: '14px' }}>Prescribed Medicines (Rx) *</span>
              <button
                type="button"
                className="cp-btn cp-btn--secondary cp-btn--sm"
                onClick={() => setMedications((p) => [...p, { ...EMPTY_MED }])}
              >
                <Plus size={14} aria-hidden="true" />
                <span>Add Medicine</span>
              </button>
            </div>

            {medications.map((m, idx) => (
              <div key={idx} className="cp-med-row">
                <div className="cp-field">
                  <label>Medicine Name</label>
                  <input
                    placeholder="e.g. Tab. Paracetamol 650mg"
                    value={m.name}
                    onChange={(e) => updateMed(idx, 'name', e.target.value)}
                    required
                  />
                </div>
                <div className="cp-field">
                  <label>Dosage</label>
                  <input placeholder="650 mg" value={m.dosage} onChange={(e) => updateMed(idx, 'dosage', e.target.value)} />
                </div>
                <div className="cp-field">
                  <label>Frequency</label>
                  <input placeholder="1-0-1" value={m.frequency} onChange={(e) => updateMed(idx, 'frequency', e.target.value)} required />
                </div>
                <div className="cp-field">
                  <label>Duration</label>
                  <input placeholder="5 days" value={m.duration} onChange={(e) => updateMed(idx, 'duration', e.target.value)} required />
                </div>
                <div className="cp-field">
                  <label>Timing</label>
                  <input placeholder="After food" value={m.timing} onChange={(e) => updateMed(idx, 'timing', e.target.value)} />
                </div>
                {medications.length > 1 && (
                  <button
                    type="button"
                    className="cp-btn cp-btn--danger cp-btn--sm"
                    onClick={() => setMedications((p) => p.filter((_, i) => i !== idx))}
                    aria-label="Remove medicine"
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="cp-field-row">
            <div className="cp-field">
              <label htmlFor="rx-labs">Lab Tests / Reports Recommended</label>
              <input id="rx-labs" placeholder="e.g. CBC, Fasting Blood Sugar, ECG" value={labTests} onChange={(e) => setLabTests(e.target.value)} />
            </div>
            <div className="cp-field">
              <label htmlFor="rx-adv">Advice &amp; Diet Instructions</label>
              <input id="rx-adv" placeholder="Drink plenty of fluids, take rest" value={advice} onChange={(e) => setAdvice(e.target.value)} />
            </div>
          </div>

          {/* Follow-Up Reminder Box */}
          <div className="cp-schedule-builder">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <strong style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '14px' }}>
                <CalendarClock size={15} aria-hidden="true" /> Follow-Up Check-Up Reminder (Shows on Patient Dashboard)
              </strong>
              <div className="cp-weekday-pills">
                {[
                  { label: '+5 Days', days: 5 },
                  { label: '+7 Days', days: 7 },
                  { label: '+14 Days', days: 14 },
                  { label: '+30 Days', days: 30 },
                ].map((opt) => (
                  <button
                    key={opt.days}
                    type="button"
                    className={`cp-chip ${followUpDate === addDaysISO(opt.days) ? 'cp-chip--active' : ''}`}
                    onClick={() => setFollowUpDate(addDaysISO(opt.days))}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="cp-field-row">
              <div className="cp-field">
                <label htmlFor="rx-fud">Next Check-Up Date</label>
                <input
                  id="rx-fud"
                  type="date"
                  min={addDaysISO(0)}
                  value={followUpDate}
                  onChange={(e) => setFollowUpDate(e.target.value)}
                />
              </div>
              <div className="cp-field">
                <label htmlFor="rx-fun">Follow-Up Reminder Note</label>
                <input
                  id="rx-fun"
                  placeholder="e.g. Doctor called for 2nd check-up with lab reports"
                  value={followUpNote}
                  onChange={(e) => setFollowUpNote(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Save + PDF + Print + WhatsApp Action Bar */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="submit" className="cp-btn cp-btn--primary" disabled={saving}>
              <span>{saving ? 'Saving…' : 'Save & Publish to Patient Account'}</span>
            </button>

            {lastSavedRx && (
              <>
                <button
                  type="button"
                  className="cp-btn cp-btn--secondary cp-btn--sm"
                  onClick={() => downloadPrescriptionPdf(lastSavedRx)}
                >
                  <FileDown size={15} aria-hidden="true" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  className="cp-btn cp-btn--secondary cp-btn--sm"
                  onClick={() => printPrescriptionPdf(lastSavedRx)}
                >
                  <Printer size={15} aria-hidden="true" />
                  <span>Print</span>
                </button>
                <a
                  href={buildWhatsAppPrescriptionUrl(lastSavedRx)}
                  target="_blank"
                  rel="noreferrer"
                  className="cp-btn cp-btn--whatsapp cp-btn--sm"
                >
                  <MessageCircle size={15} aria-hidden="true" />
                  <span>Send on WhatsApp</span>
                </a>
              </>
            )}
          </div>
        </form>
      </section>

      {/* Issued Prescriptions History Table */}
      <div tabIndex={0} role="region" aria-labelledby={captionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={captionId} className="visually-hidden">Issued clinic prescriptions</caption>
          <thead>
            <tr>
              <th scope="col">Rx No</th>
              <th scope="col">Patient</th>
              <th scope="col">Doctor</th>
              <th scope="col">Diagnosis &amp; Follow-Up</th>
              <th scope="col">PDF / Print / WhatsApp</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={5} className="cp-table__empty">Loading prescriptions…</td></tr>
            ) : prescriptions.length === 0 ? (
              <tr><td colSpan={5} className="cp-table__empty">No prescriptions issued yet.</td></tr>
            ) : (
              prescriptions.map((rx) => (
                <tr key={rx.id}>
                  <td className="cp-mono">
                    <strong>{rx.rx_number}</strong>
                    <div className="cp-cell-sub">{rx.patient_snapshot?.visit_date}</div>
                  </td>
                  <td>
                    <strong>{rx.patient_snapshot?.name}</strong>
                    <div className="cp-cell-sub cp-mono">{rx.patient_snapshot?.phone}</div>
                  </td>
                  <td>
                    <strong>Dr. {rx.doctor_snapshot?.name}</strong>
                    <div className="cp-cell-sub">{rx.doctor_snapshot?.specialization}</div>
                  </td>
                  <td>
                    <div>{rx.diagnosis}</div>
                    {rx.follow_up_date && (
                      <div className="cp-cell-sub cp-mono" style={{ color: 'var(--primary)' }}>
                        Follow-up: {rx.follow_up_date}
                      </div>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button type="button" className="cp-btn cp-btn--primary cp-btn--sm" onClick={() => downloadPrescriptionPdf(rx)}>
                        <FileDown size={13} aria-hidden="true" />
                        <span>PDF</span>
                      </button>
                      <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={() => printPrescriptionPdf(rx)}>
                        <Printer size={13} aria-hidden="true" />
                        <span>Print</span>
                      </button>
                      <a
                        href={buildWhatsAppPrescriptionUrl(rx)}
                        target="_blank"
                        rel="noreferrer"
                        className="cp-btn cp-btn--whatsapp cp-btn--sm"
                      >
                        <MessageCircle size={13} aria-hidden="true" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
