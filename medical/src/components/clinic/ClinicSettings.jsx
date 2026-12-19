import React, { useState, useEffect, useId } from 'react';
import { Save, FileText } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import LocationMapPicker from '../shared/LocationMapPicker';

const ACCENT_PRESETS = ['#2563eb', '#0284c7', '#059669', '#0f766e', '#1d4ed8', '#334155'];

export default function ClinicSettings() {
  useDocumentTitle('Clinic Location & Rx Pad');
  const { refreshUser } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    name: '',
    clinic_type: 'pharmacy',
    license_no: '',
    phone: '',
    address: '',
    city: '',
    pincode: '',
    latitude: 22.666,
    longitude: 87.7429,
    opening_hours: '08:30 AM - 09:30 PM',
    rx_tagline: 'Community Pharmacy & Visiting Specialist Clinic',
    rx_header_note: '',
    rx_footer_note: 'Please bring this prescription on your follow-up visit.',
    rx_accent_color: '#2563eb',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const nameId = useId();

  useEffect(() => {
    api
      .get('/api/clinic/profile')
      .then((res) => {
        if (res?.clinic) {
          const c = res.clinic;
          setForm({
            name: c.name || '',
            clinic_type: c.clinic_type || 'pharmacy',
            license_no: c.license_no || '',
            phone: c.phone || '',
            address: c.address || '',
            city: c.city || '',
            pincode: c.pincode || '',
            latitude: c.latitude ?? 22.666,
            longitude: c.longitude ?? 87.7429,
            opening_hours: c.opening_hours || '08:30 AM - 09:30 PM',
            rx_tagline: c.rx_tagline || '',
            rx_header_note: c.rx_header_note || '',
            rx_footer_note: c.rx_footer_note || '',
            rx_accent_color: c.rx_accent_color || '#2563eb',
          });
        }
      })
      .catch((err) => toast.error(err.message || 'Could not load clinic settings.'))
      .finally(() => setIsLoading(false));
  }, [toast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/api/clinic/profile', form);
      await refreshUser();
      toast.success(res.message || 'Clinic profile saved.');
    } catch (err) {
      toast.error(err.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="cp-portal-page">
        <p className="cp-muted">Loading clinic profile…</p>
      </div>
    );
  }

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Clinic <span className="cp-accent-store">Location &amp; Rx Letterhead</span>
          </h1>
          <p className="cp-page-subtitle">
            Pin your exact clinic GPS location for distance search &amp; routes, and brand your PDF prescription pad.
          </p>
        </div>
      </header>

      <form onSubmit={handleSave} style={{ display: 'grid', gap: '20px' }}>
        <section className="cp-card" style={{ display: 'grid', gap: '16px' }}>
          <h2 style={{ fontSize: '16px', margin: 0 }}>1. Clinic / Pharmacy Details &amp; GPS Location</h2>

          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor={nameId}>Clinic / Pharmacy Name *</label>
              <input id={nameId} value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
            </div>
            <div className="cp-field">
              <label htmlFor="cs-phone">Phone / Counter No *</label>
              <input id="cs-phone" type="tel" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} required />
            </div>
            <div className="cp-field">
              <label htmlFor="cs-lic">License No</label>
              <input id="cs-lic" value={form.license_no} onChange={(e) => setForm((p) => ({ ...p, license_no: e.target.value }))} />
            </div>
            <div className="cp-field">
              <label htmlFor="cs-hrs">Opening Hours</label>
              <input id="cs-hrs" value={form.opening_hours} onChange={(e) => setForm((p) => ({ ...p, opening_hours: e.target.value }))} />
            </div>
          </div>

          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor="cs-addr">Full Address *</label>
              <input id="cs-addr" value={form.address} onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))} required />
            </div>
            <div className="cp-field">
              <label htmlFor="cs-city">City / Town</label>
              <input id="cs-city" value={form.city} onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))} />
            </div>
            <div className="cp-field">
              <label htmlFor="cs-pin">Pincode</label>
              <input id="cs-pin" value={form.pincode} onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value }))} />
            </div>
          </div>

          <LocationMapPicker
            latitude={form.latitude}
            longitude={form.longitude}
            onChange={({ latitude, longitude }) => setForm((p) => ({ ...p, latitude, longitude }))}
            height="260px"
            label={form.name || 'Clinic Location'}
          />
        </section>

        <section className="cp-card">
          <h2 style={{ fontSize: '16px', marginBottom: '16px' }}>2. Custom PDF Prescription Letterhead</h2>
          <div className="cp-rx-format-grid">
            <div style={{ display: 'grid', gap: '14px' }}>
              <div className="cp-field">
                <label htmlFor="cs-tag">Header Tagline</label>
                <input id="cs-tag" value={form.rx_tagline} onChange={(e) => setForm((p) => ({ ...p, rx_tagline: e.target.value }))} />
              </div>
              <div className="cp-field">
                <label htmlFor="cs-hn">Optional Header Note</label>
                <input id="cs-hn" placeholder="e.g. ECG & Pathology Available" value={form.rx_header_note} onChange={(e) => setForm((p) => ({ ...p, rx_header_note: e.target.value }))} />
              </div>
              <div className="cp-field">
                <label htmlFor="cs-fn">PDF Footer Note</label>
                <input id="cs-fn" value={form.rx_footer_note} onChange={(e) => setForm((p) => ({ ...p, rx_footer_note: e.target.value }))} />
              </div>
              <div>
                <span style={{ fontSize: '13.5px', fontWeight: 600, display: 'block', marginBottom: '8px' }}>
                  Letterhead Accent Color
                </span>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  {ACCENT_PRESETS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, rx_accent_color: hex }))}
                      style={{
                        width: '30px',
                        height: '30px',
                        borderRadius: '50%',
                        background: hex,
                        border: form.rx_accent_color === hex ? '3px solid var(--ink)' : '2px solid transparent',
                        cursor: 'pointer',
                      }}
                      aria-label={`Select color ${hex}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="cp-rx-preview">
              <div className="cp-rx-preview__bar" style={{ background: form.rx_accent_color }} />
              <div className="cp-rx-preview__head">
                <h3 style={{ color: form.rx_accent_color }}>{form.name || 'Your Clinic Name'}</h3>
                <p>{form.rx_tagline}</p>
                <p>
                  {form.address} {form.city ? `, ${form.city}` : ''} · {form.phone}
                </p>
                {form.license_no && <p className="cp-mono">Lic: {form.license_no}</p>}
              </div>
              <div style={{ padding: '16px 20px', fontSize: '12.5px', color: 'var(--muted)' }}>
                <FileText size={14} aria-hidden="true" /> Doctor details auto-populate from each booking.
              </div>
              <div className="cp-rx-preview__foot">{form.rx_footer_note}</div>
            </div>
          </div>
        </section>

        <div>
          <button type="submit" className="cp-btn cp-btn--primary" disabled={saving}>
            <Save size={16} aria-hidden="true" />
            <span>{saving ? 'Saving…' : 'Save Clinic & Rx Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
