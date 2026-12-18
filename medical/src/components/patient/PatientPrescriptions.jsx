import React, { useState, useEffect, useCallback } from 'react';
import { FileDown, Eye, FileText, Calendar } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import {
  downloadPrescriptionPdf,
  openPrescriptionPdfPreview,
} from '../../utils/pdfPrescription';

export default function PatientPrescriptions() {
  useDocumentTitle('My Digital Prescriptions');
  const toast = useToast();

  const [prescriptions, setPrescriptions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadPrescriptions = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.get('/api/prescriptions/my');
      setPrescriptions(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.message || 'Unable to load prescriptions.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadPrescriptions();
  }, [loadPrescriptions]);

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            My <span>Prescriptions (PDF)</span>
          </h1>
          <p className="cp-page-subtitle">
            View and download pharmacy-branded PDF prescriptions issued after your consultations.
          </p>
        </div>
      </header>

      {isLoading ? (
        <div className="cp-empty-state" aria-busy="true">
          <div className="cp-spinner" aria-hidden="true" />
          <p>Loading prescriptions…</p>
        </div>
      ) : prescriptions.length === 0 ? (
        <div className="cp-empty-state">
          <FileText size={34} aria-hidden="true" />
          <h2>No prescriptions yet</h2>
          <p>
            Once a pharmacy issues a digital prescription after your booked visit, it will appear
            here automatically with one-click PDF download.
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          {prescriptions.map((rx) => {
            const pharmacy = rx.pharmacy_snapshot || {};
            const doctor = rx.doctor_snapshot || {};
            const patient = rx.patient_snapshot || {};
            const meds = Array.isArray(rx.medications) ? rx.medications : [];
            const accent = pharmacy.rx_accent_color || '#2563eb';

            return (
              <article
                key={rx.id}
                className="cp-card"
                style={{ borderTop: `4px solid ${accent}` }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                  <div>
                    <span className="cp-badge cp-badge--info cp-mono" style={{ marginBottom: '6px' }}>
                      {rx.rx_number}
                    </span>
                    <h2 style={{ fontSize: '19px', margin: '0 0 2px', color: accent }}>
                      {pharmacy.store_name || 'Partner Pharmacy'}
                    </h2>
                    <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--ink-secondary)' }}>
                      <strong>Dr. {doctor.name}</strong> ({doctor.qualification} ·{' '}
                      {doctor.specialization}) · Visit: {patient.visit_date || '—'}
                    </p>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="cp-btn cp-btn--primary cp-btn--sm"
                      onClick={() => downloadPrescriptionPdf(rx)}
                    >
                      <FileDown size={15} aria-hidden="true" />
                      <span>Download PDF</span>
                    </button>
                    <button
                      type="button"
                      className="cp-btn cp-btn--secondary cp-btn--sm"
                      onClick={() => openPrescriptionPdfPreview(rx)}
                    >
                      <Eye size={15} aria-hidden="true" />
                      <span>Preview / Print</span>
                    </button>
                  </div>
                </div>

                <div style={{ marginBottom: '12px', fontSize: '14px' }}>
                  <strong>Diagnosis:</strong> {rx.diagnosis}
                  {rx.chief_complaints && (
                    <div className="cp-muted">Symptoms: {rx.chief_complaints}</div>
                  )}
                </div>

                {meds.length > 0 && (
                  <div className="cp-table-wrapper" style={{ marginBottom: '12px' }}>
                    <table className="cp-table">
                      <thead>
                        <tr>
                          <th scope="col">Medicine</th>
                          <th scope="col">Dosage</th>
                          <th scope="col">Frequency</th>
                          <th scope="col">Duration</th>
                          <th scope="col">Timing</th>
                        </tr>
                      </thead>
                      <tbody>
                        {meds.map((m, idx) => (
                          <tr key={idx}>
                            <td><strong>{m.name}</strong></td>
                            <td>{m.dosage || '—'}</td>
                            <td className="cp-mono">{m.frequency}</td>
                            <td>{m.duration}</td>
                            <td>{m.timing || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {(rx.advice || rx.follow_up_date) && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', fontSize: '13.5px', color: 'var(--ink-secondary)' }}>
                    {rx.advice && <span><strong>Advice:</strong> {rx.advice}</span>}
                    {rx.follow_up_date && (
                      <span className="cp-mono" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                        <Calendar size={13} aria-hidden="true" /> Follow-up: {rx.follow_up_date}
                      </span>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
