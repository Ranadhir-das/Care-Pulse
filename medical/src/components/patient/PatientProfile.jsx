import React, { useState, useId } from 'react';
import { Save, Mail, Droplets, CheckCircle2 } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function PatientProfile() {
  useDocumentTitle('My Profile');
  const { user, refreshUser } = useAuth();
  const toast = useToast();

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    gender: user?.gender || 'male',
    dob: user?.dob ? String(user.dob).slice(0, 10) : '',
    blood_group: user?.blood_group || '',
    address: user?.address || '',
  });
  const [saving, setSaving] = useState(false);

  const nameId = useId();
  const phoneId = useId();
  const genderId = useId();
  const dobId = useId();
  const bloodId = useId();
  const addrId = useId();

  const completedFields = [
    form.name,
    form.phone,
    form.gender,
    form.dob,
    form.blood_group,
    form.address,
  ].filter(Boolean).length;
  const completionPct = Math.round((completedFields / 6) * 100);

  const initials = (form.name || user?.name || 'PT')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/api/auth/profile', form);
      await refreshUser();
      toast.success('Your profile has been updated.');
    } catch (err) {
      toast.error(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            My <span>Profile</span>
          </h1>
          <p className="cp-page-subtitle">
            Keep your personal details up to date for 1-click slot booking and accurate prescriptions.
          </p>
        </div>
      </header>

      <section className="cp-dash-hero" aria-label="Account summary" style={{ maxWidth: '760px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <div
            className="cp-store-profile__avatar cp-avatar--patient"
            style={{ inlineSize: '52px', blockSize: '52px', fontSize: '18px' }}
            aria-hidden="true"
          >
            {initials}
          </div>
          <div>
            <h2 style={{ margin: '0 0 4px', fontSize: '20px' }}>{form.name || user?.name}</h2>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', fontSize: '13px', color: 'var(--ink-secondary)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Mail size={13} aria-hidden="true" />
                {user?.email}
              </span>
              {form.blood_group && (
                <span className="cp-badge cp-badge--danger cp-mono">
                  <Droplets size={11} aria-hidden="true" /> {form.blood_group}
                </span>
              )}
              <span className="cp-status-chip cp-status-chip--ok">
                <CheckCircle2 size={12} aria-hidden="true" /> {completionPct}% complete
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="cp-card" style={{ maxWidth: '760px' }}>
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '16px' }}>
          <div className="cp-field-row">
            <div className="cp-field">
              <label htmlFor={nameId}>Full Name *</label>
              <input
                id={nameId}
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor={phoneId}>Phone Number</label>
              <input
                id={phoneId}
                type="tel"
                placeholder="+91 9876543210"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </div>
          </div>

          <div className="cp-field-row">
            <div className="cp-field">
              <label htmlFor={dobId}>Date of Birth</label>
              <input
                id={dobId}
                type="date"
                max={new Date().toISOString().split('T')[0]}
                value={form.dob}
                onChange={(e) => setForm((p) => ({ ...p, dob: e.target.value }))}
              />
            </div>
            <div className="cp-field">
              <label htmlFor={genderId}>Gender</label>
              <select
                id={genderId}
                value={form.gender}
                onChange={(e) => setForm((p) => ({ ...p, gender: e.target.value }))}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="cp-field-row">
            <div className="cp-field">
              <label htmlFor={bloodId}>Blood Group</label>
              <select
                id={bloodId}
                value={form.blood_group}
                onChange={(e) => setForm((p) => ({ ...p, blood_group: e.target.value }))}
              >
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg || 'none'} value={bg}>
                    {bg || 'Select Blood Group'}
                  </option>
                ))}
              </select>
            </div>
            <div className="cp-field">
              <label htmlFor={addrId}>Home Address</label>
              <input
                id={addrId}
                placeholder="Town, Street, Pincode"
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <button type="submit" className="cp-btn cp-btn--primary" disabled={saving}>
              <Save size={16} aria-hidden="true" />
              <span>{saving ? 'Saving…' : 'Save Profile'}</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
