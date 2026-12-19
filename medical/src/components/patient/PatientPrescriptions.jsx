import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { FileDown, Eye, FileText, Calendar, Search, Activity, FlaskConical } from 'lucide-react';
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
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const searchId = useId();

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return prescriptions;
    return prescriptions.filter((rx) => {
      const doc = rx.doctor_snapshot || {};
      const pharmacy = rx.pharmacy_snapshot || {};
      const meds = Array.isArray(rx.medications) ? rx.medications : [];
      return (
        (rx.rx_number || '').toLowerCase().includes(q) ||
        (rx.diagnosis || '').toLowerCase().includes(q) ||
        (doc.name || '').toLowerCase().includes(q) ||
        (doc.specialization || '').toLowerCase().includes(q) ||
        (pharmacy.store_name || '').toLowerCase().includes(q) ||
        meds.some((m) => (m.name || '').toLowerCase().includes(q))
      );
    });
  }, [prescriptions, search]);

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            My <span>Prescriptions (PDF)</span>
          </h1>
          <p className="cp-page-subtitle">
            Search, preview, and download pharmacy-branded digital prescriptions from your visits.
          </p>
        </div>
      </header>

      {prescriptions.length > 0 && (
        <div className="cp-toolbar-card">
          <div className="cp-search-inline cp-toolbar-search">
            <label htmlFor={searchId} className="visually-hidden">
              Search prescriptions by doctor, diagnosis, medicine, or pharmacy
            </label>
            <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
            <input
              id={searchId}
              type="search"
              placeholder="Search by doctor, diagnosis, medicine name, or pharmacy…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <span className="cp-mono cp-muted" style={{ fontSize: '13px' }}>
            {filtered.length} of {prescriptions.length} prescriptions
          </span>
        </div>
      )}

      {isLoading ? (
        <div className="cp-empty-state" aria-busy="true">
          <div className="cp-spinner" aria-hidden="true" />
          <p>Loading prescriptions…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="cp-empty-state">
          <FileText size={34} aria-hidden="true" />
          <h2>{search ? 'No matching prescriptions' : 'No prescriptions yet'}</h2>
          <p>
            {search
              ? 'Try searching with a different doctor name, medicine, or diagnosis.'
              : 'Once a pharmacy issues a digital prescription after your booked visit, it will appear here automatically with one-click PDF download.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          {filtered.map((rx) => {
            const pharmacy = rx.pharmacy_snapshot || {};
            const doctor = rx.doctor_snapshot || {};
            const patient = rx.patient_snapshot || {};
            const vitals = rx.vitals || {};
            const meds = Array.isArray(rx.medications) ? rx.medications : [];
            const accent = pharmacy.rx_accent_color || '#2563eb';
            const vitalItems = [
              vitals.bp && `BP: ${vitals.bp}`,
              vitals.pulse && `Pulse: ${vitals.pulse}`,
              vitals.temp && `Temp: ${vitals.temp}`,
              vitals.weight && `Wt: ${vitals.weight}`,
              vitals.spo2 && `SpO2: ${vitals.spo2}`,
            ].filter(Boolean);

            return (
              <article
                key={rx.id}
                className="cp-card"
                style={{ borderTop: `4px solid ${accent}` }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
                  <div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '6px' }}>
                      <span className="cp-badge cp-badge--info cp-mono">{rx.rx_number}</span>
                      {rx.follow_up_date && (
                        <span className="cp-badge cp-badge--warning cp-mono">
                          <Calendar size={12} aria-hidden="true" /> Follow-up: {rx.follow_up_date}
                        </span>
                      )}
                    </div>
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

                {vitalItems.length > 0 && (
                  <div className="cp-tag-list" style={{ marginBottom: '12px' }}>
                    <span className="cp-badge cp-badge--success">
                      <Activity size={12} aria-hidden="true" /> Vitals
                    </span>
                    {vitalItems.map((v) => (
                      <span key={v} className="cp-tag cp-mono">
                        {v}
                      </span>
                    ))}
                  </div>
                )}

                <div style={{ marginBottom: '12px', fontSize: '14px' }}>
                  <strong>Diagnosis:</strong> {rx.diagnosis}
                  {rx.chief_complaints && (
                    <div className="cp-muted">Symptoms: {rx.chief_complaints}</div>
                  )}
                </div>

                {meds.length > 0 && (
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label={`Prescribed medicines for ${rx.rx_number}`}
                    className="cp-table-wrapper"
                    style={{ marginBottom: '12px' }}
                  >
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

                {(rx.lab_tests || rx.advice) && (
                  <div style={{ display: 'grid', gap: '6px', fontSize: '13.5px', color: 'var(--ink-secondary)' }}>
                    {rx.lab_tests && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <FlaskConical size={14} aria-hidden="true" />
                        <strong>Lab Tests:</strong> {rx.lab_tests}
                      </span>
                    )}
                    {rx.advice && (
                      <span>
                        <strong>Advice:</strong> {rx.advice}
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
