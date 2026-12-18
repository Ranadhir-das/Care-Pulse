import React, { useState, useId } from 'react';
import { Save } from 'lucide-react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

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
            Keep your personal details up to date for faster slot bookings and accurate prescriptions.
          </p>
        </div>
      </header>

      <section className="cp-card" style={{ maxWidth: '680px' }}>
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
              <input
                id={bloodId}
                placeholder="e.g. O+, B+"
                value={form.blood_group}
                onChange={(e) => setForm((p) => ({ ...p, blood_group: e.target.value }))}
              />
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
