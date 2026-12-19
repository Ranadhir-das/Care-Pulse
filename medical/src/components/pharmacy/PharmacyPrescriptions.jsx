import React, { useState, useEffect, useCallback, useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2, FileDown, Eye, FileText, Stethoscope } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  downloadPrescriptionPdf,
  openPrescriptionPdfPreview,
} from '../../utils/pdfPrescription';

const EMPTY_MED = {
  name: '',
  dosage: '',
  frequency: '1-0-1',
  duration: '5 days',
  timing: 'After food',
  notes: '',
};

export default function PharmacyPrescriptions() {
  useDocumentTitle('Pharmacy Prescription Desk');
  const toast = useToast();
  const [searchParams] = useSearchParams();

  const [bookings, setBookings] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState(
    searchParams.get('appointmentId') || searchParams.get('bookingId') || ''
  );

  const [vitals, setVitals] = useState({ bp: '', pulse: '', temp: '', weight: '', spo2: '' });
  const [chiefComplaints, setChiefComplaints] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [medications, setMedications] = useState([{ ...EMPTY_MED }]);
  const [labTests, setLabTests] = useState('');
  const [advice, setAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');

  const [lastSavedRx, setLastSavedRx] = useState(null);
  const [saving, setSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const tableCaptionId = useId();

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [bookData, rxData] = await Promise.all([
        api.get('/api/pharmacy/bookings'),
        api.get('/api/prescriptions/pharmacy'),
      ]);
      const eligible = (Array.isArray(bookData) ? bookData : []).filter((b) =>
        ['confirmed', 'checked_in', 'in_consultation', 'completed'].includes(b.status)
      );
      setBookings(eligible);
      setPrescriptions(Array.isArray(rxData) ? rxData : []);
    } catch (err) {
      toast.error(err.message || 'Failed to load prescription desk data.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // If selecting an appointment that already has a prescription, prefill for editing
  useEffect(() => {
    if (!selectedAppointmentId) return;
    const existing = prescriptions.find(
      (rx) => String(rx.appointment_id) === String(selectedAppointmentId)
    );
    if (existing) {
      setVitals({
        bp: existing.vitals?.bp || '',
        pulse: existing.vitals?.pulse || '',
        temp: existing.vitals?.temp || '',
        weight: existing.vitals?.weight || '',
        spo2: existing.vitals?.spo2 || '',
      });
      setChiefComplaints(existing.chief_complaints || '');
      setDiagnosis(existing.diagnosis || '');
      setMedications(
        Array.isArray(existing.medications) && existing.medications.length > 0
          ? existing.medications
          : [{ ...EMPTY_MED }]
      );
      setLabTests(existing.lab_tests || '');
      setAdvice(existing.advice || '');
      setFollowUpDate(existing.follow_up_date || '');
    } else {
      const matchedBooking = bookings.find((b) => String(b.id) === String(selectedAppointmentId));
      setVitals({ bp: '', pulse: '', temp: '', weight: '', spo2: '' });
      setChiefComplaints(matchedBooking?.patient_notes || '');
      setDiagnosis('');
      setMedications([{ ...EMPTY_MED }]);
      setLabTests('');
      setAdvice('');
      setFollowUpDate('');
    }
  }, [selectedAppointmentId, prescriptions, bookings]);

  const selectedBooking = bookings.find((b) => String(b.id) === String(selectedAppointmentId));

  const updateMedRow = (idx, field, val) => {
    setMedications((prev) => prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row)));
  };

  const addMedRow = () => setMedications((prev) => [...prev, { ...EMPTY_MED }]);

  const removeMedRow = (idx) => {
    setMedications((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSaveAndGenerate = async (e) => {
    e.preventDefault();
    if (!selectedAppointmentId) {
      toast.error('Please select a booked patient first.');
      return;
    }

    const validMeds = medications.filter((m) => m.name.trim());
    if (validMeds.length === 0) {
      toast.error('Add at least one medicine to generate the prescription PDF.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.post('/api/prescriptions', {
        appointment_id: Number(selectedAppointmentId),
        vitals,
        chief_complaints: chiefComplaints.trim(),
        diagnosis: diagnosis.trim(),
        medications: validMeds,
        lab_tests: labTests.trim(),
        advice: advice.trim(),
        follow_up_date: followUpDate || null,
      });

      setLastSavedRx(res.prescription);
      toast.success('Branded PDF prescription generated and delivered to the patient account.');
      downloadPrescriptionPdf(res.prescription);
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
            Pharmacy <span className="cp-accent-store">Prescription Desk</span>
          </h1>
          <p className="cp-page-subtitle">
            Select a booked patient, enter consultation details, and generate a pharmacy-branded PDF
            prescription with the doctor&apos;s details auto-filled from the booking.
          </p>
        </div>
      </header>

      <section className="cp-card">
        <form onSubmit={handleSaveAndGenerate} style={{ display: 'grid', gap: '20px' }}>
          {/* Step 1: Select booked patient */}
          <div className="cp-field">
            <label htmlFor="rx-patient-select">1. Select Booked Patient *</label>
            <select
              id="rx-patient-select"
              value={selectedAppointmentId}
              onChange={(e) => {
                setSelectedAppointmentId(e.target.value);
                setLastSavedRx(null);
              }}
              required
            >
              <option value="">Choose a paid/confirmed patient booking…</option>
              {bookings.map((b) => (
                <option key={b.id} value={b.id}>
                  #{b.token_number || '-'} · {b.patient_name} — Dr. {b.doctor_name} ({b.appointment_date}{' '}
                  {b.slot_start_time}){b.rx_number ? ` [Has ${b.rx_number}]` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Auto-populated Doctor & Patient Banner */}
          {selectedBooking && (
            <div className="cp-rx-autofill-banner">
              <div>
                <span className="cp-badge cp-badge--info" style={{ marginBottom: '6px' }}>
                  <Stethoscope size={13} aria-hidden="true" />
                  <span>Auto-filled from Patient Booking</span>
                </span>
                <p style={{ margin: '4px 0', fontSize: '14px' }}>
                  <strong>Patient:</strong> {selectedBooking.patient_name}
                  {selectedBooking.patient_age ? ` (${selectedBooking.patient_age}y)` : ''} ·{' '}
                  {selectedBooking.patient_phone}
                </p>
                <p style={{ margin: '4px 0', fontSize: '14px' }}>
                  <strong>Visiting Doctor:</strong> Dr. {selectedBooking.doctor_name} (
                  {selectedBooking.doctor_qualification || 'MBBS'} ·{' '}
                  {selectedBooking.doctor_specialization})
                  {selectedBooking.doctor_registration_no
                    ? ` · Reg: ${selectedBooking.doctor_registration_no}`
                    : ''}
                </p>
              </div>
              <div className="cp-mono" style={{ fontSize: '12px', color: 'var(--muted)' }}>
                <div>Ref: {selectedBooking.booking_code}</div>
                <div>
                  Visit: {selectedBooking.appointment_date} ({selectedBooking.slot_start_time})
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Vitals */}
          <div>
            <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink-secondary)', marginBottom: '8px' }}>
              2. Patient Vitals (optional)
            </p>
            <div className="cp-inline-form">
              <div className="cp-field">
                <label htmlFor="v-bp">BP</label>
                <input
                  id="v-bp"
                  placeholder="120/80 mmHg"
                  value={vitals.bp}
                  onChange={(e) => setVitals((v) => ({ ...v, bp: e.target.value }))}
                />
              </div>
              <div className="cp-field">
                <label htmlFor="v-pulse">Pulse</label>
                <input
                  id="v-pulse"
                  placeholder="76 bpm"
                  value={vitals.pulse}
                  onChange={(e) => setVitals((v) => ({ ...v, pulse: e.target.value }))}
                />
              </div>
              <div className="cp-field">
                <label htmlFor="v-temp">Temperature</label>
                <input
                  id="v-temp"
                  placeholder="98.6 °F"
                  value={vitals.temp}
                  onChange={(e) => setVitals((v) => ({ ...v, temp: e.target.value }))}
                />
              </div>
              <div className="cp-field">
                <label htmlFor="v-wt">Weight</label>
                <input
                  id="v-wt"
                  placeholder="65 kg"
                  value={vitals.weight}
                  onChange={(e) => setVitals((v) => ({ ...v, weight: e.target.value }))}
                />
              </div>
              <div className="cp-field">
                <label htmlFor="v-spo2">SpO2</label>
                <input
                  id="v-spo2"
                  placeholder="99%"
                  value={vitals.spo2}
                  onChange={(e) => setVitals((v) => ({ ...v, spo2: e.target.value }))}
                />
              </div>
            </div>
          </div>

          {/* Step 3: Clinical Notes */}
          <div className="cp-field-row">
            <div className="cp-field">
              <label htmlFor="rx-complaints">Chief Complaints / Symptoms</label>
              <textarea
                id="rx-complaints"
                placeholder="e.g. Fever for 2 days, mild cough"
                value={chiefComplaints}
                onChange={(e) => setChiefComplaints(e.target.value)}
              />
            </div>
            <div className="cp-field">
              <label htmlFor="rx-diagnosis">Clinical Diagnosis *</label>
              <textarea
                id="rx-diagnosis"
                placeholder="e.g. Acute Viral Upper Respiratory Infection"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Step 4: Medications Table */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <p style={{ fontSize: '14px', fontWeight: 600, margin: 0 }}>3. Prescribed Medicines (Rx) *</p>
              <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={addMedRow}>
                <Plus size={14} aria-hidden="true" />
                <span>Add Medicine Row</span>
              </button>
            </div>

            <div style={{ display: 'grid', gap: '10px' }}>
              {medications.map((med, idx) => (
                <div key={idx} className="cp-med-row">
                  <input
                    type="text"
                    placeholder="Medicine name (e.g. Tab. Paracetamol)"
                    value={med.name}
                    onChange={(e) => updateMedRow(idx, 'name', e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Dosage (500mg)"
                    value={med.dosage}
                    onChange={(e) => updateMedRow(idx, 'dosage', e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Freq (1-0-1)"
                    value={med.frequency}
                    onChange={(e) => updateMedRow(idx, 'frequency', e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Duration (5 days)"
                    value={med.duration}
                    onChange={(e) => updateMedRow(idx, 'duration', e.target.value)}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Timing (After food)"
                    value={med.timing}
                    onChange={(e) => updateMedRow(idx, 'timing', e.target.value)}
                  />
                  <button
                    type="button"
                    className="cp-icon-btn"
                    onClick={() => removeMedRow(idx)}
                    aria-label="Remove medicine row"
                    disabled={medications.length === 1}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Step 5: Lab Tests, Advice & Follow-up */}
          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor="rx-labs">Recommended Tests / Labs</label>
              <input
                id="rx-labs"
                placeholder="e.g. CBC, Fasting Blood Sugar"
                value={labTests}
                onChange={(e) => setLabTests(e.target.value)}
              />
            </div>
            <div className="cp-field">
              <label htmlFor="rx-advice">Advice / Precautions</label>
              <input
                id="rx-advice"
                placeholder="e.g. Drink warm water, rest for 3 days"
                value={advice}
                onChange={(e) => setAdvice(e.target.value)}
              />
            </div>
            <div className="cp-field">
              <label htmlFor="rx-followup">Follow-up Date</label>
              <input
                id="rx-followup"
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="submit" className="cp-btn cp-btn--store" disabled={saving || !selectedAppointmentId}>
              <FileText size={16} aria-hidden="true" />
              <span>{saving ? 'Generating PDF…' : 'Save & Download Branded PDF Prescription'}</span>
            </button>

            {lastSavedRx && (
              <button
                type="button"
                className="cp-btn cp-btn--secondary"
                onClick={() => openPrescriptionPdfPreview(lastSavedRx)}
              >
                <Eye size={16} aria-hidden="true" />
                <span>Preview Last PDF ({lastSavedRx.rx_number})</span>
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Issued Prescriptions History */}
      <div tabIndex={0} role="region" aria-labelledby={tableCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">
            Prescriptions issued from this pharmacy
          </caption>
          <thead>
            <tr>
              <th scope="col">Rx No</th>
              <th scope="col">Patient</th>
              <th scope="col">Doctor</th>
              <th scope="col">Diagnosis</th>
              <th scope="col">PDF Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  Loading prescriptions…
                </td>
              </tr>
            ) : prescriptions.length === 0 ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  No digital prescriptions issued yet.
                </td>
              </tr>
            ) : (
              prescriptions.map((rx) => (
                <tr key={rx.id}>
                  <td className="cp-mono">
                    <strong>{rx.rx_number}</strong>
                    <div className="cp-cell-sub">{rx.patient_snapshot?.visit_date}</div>
                  </td>
                  <td>
                    <strong>{rx.patient_snapshot?.name}</strong>
                    <div className="cp-cell-sub">{rx.patient_snapshot?.phone}</div>
                  </td>
                  <td>
                    <strong>Dr. {rx.doctor_snapshot?.name}</strong>
                    <div className="cp-cell-sub">{rx.doctor_snapshot?.specialization}</div>
                  </td>
                  <td>{rx.diagnosis}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="cp-btn cp-btn--primary cp-btn--sm"
                        onClick={() => downloadPrescriptionPdf(rx)}
                      >
                        <FileDown size={14} aria-hidden="true" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        className="cp-btn cp-btn--secondary cp-btn--sm"
                        onClick={() => openPrescriptionPdfPreview(rx)}
                      >
                        <Eye size={14} aria-hidden="true" />
                        <span>Print</span>
                      </button>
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
