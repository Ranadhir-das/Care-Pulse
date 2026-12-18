import React, { useState, useEffect, useId } from 'react';
import { Save, FileText } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import LocationMapPicker from '../shared/LocationMapPicker';

const ACCENT_PRESETS = ['#2563eb', '#0284c7', '#059669', '#0f766e', '#1d4ed8', '#334155'];

export default function PharmacyLocationSettings() {
  useDocumentTitle('Location & Prescription Format');
  const { refreshUser } = useAuth();
  const toast = useToast();

  const [formData, setFormData] = useState({
    store_name: '',
    license_no: '',
    address: '',
    city: '',
    pincode: '',
    latitude: 22.666,
    longitude: 87.7429,
    contact_info: '',
    opening_hours: '09:00 AM - 09:00 PM',
    rx_tagline: 'Community Pharmacy & Visiting Specialist Chamber',
    rx_header_note: '',
    rx_footer_note: 'Please bring this prescription on your follow-up visit.',
    rx_accent_color: '#2563eb',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const nameId = useId();
  const licId = useId();
  const phoneId = useId();
  const hoursId = useId();
  const addrId = useId();
  const cityId = useId();
  const pinId = useId();
  const tagId = useId();
  const headNoteId = useId();
  const footNoteId = useId();

  useEffect(() => {
    api
      .get('/api/pharmacy/me')
      .then((res) => {
        if (res?.pharmacy) {
          const p = res.pharmacy;
          setFormData({
            store_name: p.store_name || '',
            license_no: p.license_no || '',
            address: p.address || '',
            city: p.city || '',
            pincode: p.pincode || '',
            latitude: p.latitude ?? 22.666,
            longitude: p.longitude ?? 87.7429,
            contact_info: p.contact_info || '',
            opening_hours: p.opening_hours || '09:00 AM - 09:00 PM',
            rx_tagline: p.rx_tagline || 'Community Pharmacy & Visiting Specialist Chamber',
            rx_header_note: p.rx_header_note || '',
            rx_footer_note:
              p.rx_footer_note || 'Please bring this prescription on your follow-up visit.',
            rx_accent_color: p.rx_accent_color || '#2563eb',
          });
        }
      })
      .catch((err) => toast.error(err.message || 'Could not load pharmacy settings.'))
      .finally(() => setIsLoading(false));
  }, [toast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/api/pharmacy/me', formData);
      await refreshUser();
      toast.success('Pharmacy location and custom PDF prescription format saved.');
    } catch (err) {
      toast.error(err.message || 'Failed to save pharmacy settings.');
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="cp-portal-page">
        <p className="cp-muted">Loading pharmacy settings…</p>
      </div>
    );
  }

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Pharmacy <span>Location &amp; Rx Format</span>
          </h1>
          <p className="cp-page-subtitle">
            Pin your store GPS for patient distance &amp; directions, and customize your pharmacy&apos;s
            PDF prescription letterhead.
          </p>
        </div>
      </header>

      <form onSubmit={handleSave} style={{ display: 'grid', gap: '24px' }}>
        {/* Section 1: Store Profile & GPS Pin */}
        <section className="cp-card" style={{ display: 'grid', gap: '18px' }}>
          <h2 style={{ fontSize: '17px', margin: 0 }}>1. Pharmacy Details &amp; Map Location</h2>

          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor={nameId}>Pharmacy / Shop Name *</label>
              <input
                id={nameId}
                type="text"
                value={formData.store_name}
                onChange={(e) => setFormData((p) => ({ ...p, store_name: e.target.value }))}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor={licId}>Drug License / Reg. No</label>
              <input
                id={licId}
                type="text"
                placeholder="e.g. WB/PM/2025/1042"
                value={formData.license_no}
                onChange={(e) => setFormData((p) => ({ ...p, license_no: e.target.value }))}
              />
            </div>

            <div className="cp-field">
              <label htmlFor={phoneId}>Counter Phone *</label>
              <input
                id={phoneId}
                type="tel"
                value={formData.contact_info}
                onChange={(e) => setFormData((p) => ({ ...p, contact_info: e.target.value }))}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor={hoursId}>Opening Hours</label>
              <input
                id={hoursId}
                type="text"
                placeholder="09:00 AM - 09:00 PM"
                value={formData.opening_hours}
                onChange={(e) => setFormData((p) => ({ ...p, opening_hours: e.target.value }))}
              />
            </div>
          </div>

          <div className="cp-inline-form">
            <div className="cp-field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor={addrId}>Full Street Address *</label>
              <input
                id={addrId}
                type="text"
                placeholder="Shop No, Road, Landmark"
                value={formData.address}
                onChange={(e) => setFormData((p) => ({ ...p, address: e.target.value }))}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor={cityId}>Town / City</label>
              <input
                id={cityId}
                type="text"
                placeholder="Ghatal"
                value={formData.city}
                onChange={(e) => setFormData((p) => ({ ...p, city: e.target.value }))}
              />
            </div>

            <div className="cp-field">
              <label htmlFor={pinId}>Pincode</label>
              <input
                id={pinId}
                type="text"
                placeholder="721212"
                value={formData.pincode}
                onChange={(e) => setFormData((p) => ({ ...p, pincode: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink-secondary)', marginBottom: '8px' }}>
              Pin exact pharmacy location on map (drag pin or click to set GPS coordinates)
            </p>
            <LocationMapPicker
              latitude={formData.latitude}
              longitude={formData.longitude}
              onChange={(lat, lng) => setFormData((p) => ({ ...p, latitude: lat, longitude: lng }))}
              editable
              height="300px"
              label={formData.store_name || 'Your Pharmacy'}
            />
          </div>
        </section>

        {/* Section 2: Per-Pharmacy PDF Prescription Format */}
        <section className="cp-card" style={{ display: 'grid', gap: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileText size={18} color="var(--primary)" aria-hidden="true" />
            <h2 style={{ fontSize: '17px', margin: 0 }}>
              2. Custom PDF Prescription Format (Letterhead)
            </h2>
          </div>

          <div className="cp-rx-format-grid">
            <div style={{ display: 'grid', gap: '14px' }}>
              <div className="cp-field">
                <label htmlFor={tagId}>Letterhead Tagline</label>
                <input
                  id={tagId}
                  type="text"
                  placeholder="e.g. 24x7 Pharmacy & Specialist Clinic"
                  value={formData.rx_tagline}
                  onChange={(e) => setFormData((p) => ({ ...p, rx_tagline: e.target.value }))}
                />
              </div>

              <div className="cp-field">
                <label htmlFor={headNoteId}>Extra Header Info (GSTIN / Timing / Branch)</label>
                <input
                  id={headNoteId}
                  type="text"
                  placeholder="e.g. Emergency Counter Open · GSTIN: 19XXXXX"
                  value={formData.rx_header_note}
                  onChange={(e) => setFormData((p) => ({ ...p, rx_header_note: e.target.value }))}
                />
              </div>

              <div className="cp-field">
                <label htmlFor={footNoteId}>Prescription Footer Note</label>
                <textarea
                  id={footNoteId}
                  placeholder="Instructions printed at the bottom of every generated PDF…"
                  value={formData.rx_footer_note}
                  onChange={(e) => setFormData((p) => ({ ...p, rx_footer_note: e.target.value }))}
                />
              </div>

              <div>
                <p style={{ fontSize: '13px', fontWeight: 600, color: 'var(--ink-secondary)', marginBottom: '8px' }}>
                  PDF Accent Color
                </p>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {ACCENT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, rx_accent_color: hex }))}
                      aria-label={`Select accent color ${hex}`}
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '50%',
                        background: hex,
                        border:
                          formData.rx_accent_color === hex ? '3px solid #0f172a' : '2px solid #fff',
                        boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                  <input
                    type="color"
                    value={formData.rx_accent_color}
                    onChange={(e) => setFormData((p) => ({ ...p, rx_accent_color: e.target.value }))}
                    aria-label="Custom hex color"
                    style={{ width: '38px', height: '32px', border: 'none', background: 'none', cursor: 'pointer' }}
                  />
                </div>
              </div>
            </div>

            {/* Live PDF Letterhead Preview */}
            <div className="cp-rx-preview" aria-label="Live PDF letterhead preview">
              <div
                className="cp-rx-preview__bar"
                style={{ backgroundColor: formData.rx_accent_color }}
              />
              <div className="cp-rx-preview__head">
                <div>
                  <strong style={{ color: formData.rx_accent_color, fontSize: '18px' }}>
                    {formData.store_name || 'Your Pharmacy Name'}
                  </strong>
                  <p style={{ margin: '2px 0', fontSize: '12px', color: '#475569' }}>
                    {formData.rx_tagline || 'Pharmacy Tagline'}
                  </p>
                  <p style={{ margin: '2px 0', fontSize: '11.5px', color: '#64748b' }}>
                    {[formData.address, formData.city, formData.pincode].filter(Boolean).join(', ') ||
                      'Pharmacy Address'}
                  </p>
                  <p style={{ margin: '2px 0', fontSize: '11px', color: '#64748b' }}>
                    {formData.contact_info ? `Ph: ${formData.contact_info}` : ''}
                    {formData.license_no ? ` · Lic: ${formData.license_no}` : ''}
                  </p>
                  {formData.rx_header_note && (
                    <p style={{ margin: '2px 0', fontSize: '11px', color: '#64748b' }}>
                      {formData.rx_header_note}
                    </p>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong style={{ fontSize: '13px' }}>Dr. [Auto from Booking]</strong>
                  <p style={{ margin: '2px 0', fontSize: '11px', color: '#2563eb' }}>
                    MBBS, MD · Specialty
                  </p>
                  <p style={{ margin: '2px 0', fontSize: '10.5px', color: '#64748b' }}>
                    Rx No: RX-2026-XXXX
                  </p>
                </div>
              </div>
              <hr style={{ border: 'none', borderTop: `2px solid ${formData.rx_accent_color}`, margin: '12px 0' }} />
              <div style={{ fontSize: '11.5px', color: '#64748b', padding: '14px 0', textAlign: 'center' }}>
                [Patient Details, Vitals, Diagnosis &amp; Medications Table appear here]
              </div>
              <div className="cp-rx-preview__foot">
                <span>{formData.rx_footer_note || 'Custom footer note'}</span>
              </div>
            </div>
          </div>
        </section>

        <div>
          <button type="submit" className="cp-btn cp-btn--primary" disabled={saving}>
            <Save size={16} aria-hidden="true" />
            <span>{saving ? 'Saving settings…' : 'Save Location & Prescription Format'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
