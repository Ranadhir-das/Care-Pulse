import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Trash2, Search, MapPin, Phone } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import LocationMapPicker from '../shared/LocationMapPicker';
import ConfirmDialog from '../shared/ConfirmDialog';
import FormModal from '../shared/FormModal';

const EMPTY_CLINIC = {
  name: '',
  clinic_type: 'pharmacy',
  license_no: '',
  owner_name: '',
  email: '',
  password: '',
  phone: '',
  address: '',
  city: '',
  pincode: '',
  opening_hours: '08:30 AM - 09:30 PM',
  latitude: 22.666,
  longitude: 87.7429,
};

export default function AdminClinics() {
  useDocumentTitle('Clinics & Pharmacies');
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [clinics, setClinics] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showForm, setShowForm] = useState(() => searchParams.get('add') === '1');

  useEffect(() => {
    if (searchParams.get('add') === '1') {
      setShowForm(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);
  const [form, setForm] = useState(EMPTY_CLINIC);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const searchId = useId();
  const tableCaptionId = useId();

  const loadClinics = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.get('/api/admin/clinics');
      setClinics(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.message || 'Failed to load clinics.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadClinics();
  }, [loadClinics]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clinics.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.city || '').toLowerCase().includes(q) ||
        (c.address || '').toLowerCase().includes(q) ||
        (c.owner_email || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q)
      );
    });
  }, [clinics, search, statusFilter]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/api/admin/clinics', {
        ...form,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
      });
      toast.success(res.message || 'Clinic created!');
      setForm(EMPTY_CLINIC);
      setShowForm(false);
      await loadClinics();
    } catch (err) {
      toast.error(err.message || 'Could not create clinic.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await api.patch(`/api/admin/clinics/${id}/status`, { status });
      toast.success(`Clinic marked ${status}.`);
      loadClinics();
    } catch (err) {
      toast.error(err.message || 'Could not update status.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/api/admin/clinics/${deleteTarget.id}`);
      toast.success(`${deleteTarget.name} removed.`);
      setDeleteTarget(null);
      loadClinics();
    } catch (err) {
      toast.error(err.message || 'Could not remove clinic.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Clinics &amp; <span>Pharmacies</span>
          </h1>
          <p className="cp-page-subtitle">
            Add a clinic or pharmacy together with its login email, password, and GPS pin in one simple step.
          </p>
        </div>
        <button
          type="button"
          className="cp-btn cp-btn--primary cp-btn--sm"
          onClick={() => setShowForm(true)}
        >
          <Plus size={15} aria-hidden="true" />
          <span>Add Clinic / Pharmacy</span>
        </button>
      </header>

      <FormModal
        open={showForm}
        title="Add New Clinic / Pharmacy"
        subtitle="Creates the clinic profile, GPS pin, and clinic portal login in one step."
        onClose={() => setShowForm(false)}
      >
        <form onSubmit={handleCreate} style={{ display: 'grid', gap: '16px' }}>
          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor="cl-name">Clinic / Pharmacy Name *</label>
              <input
                id="cl-name"
                autoFocus
                placeholder="e.g. Apollo Medical & Clinic"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="cl-type">Facility Type</label>
              <select
                id="cl-type"
                value={form.clinic_type}
                onChange={(e) => setForm((p) => ({ ...p, clinic_type: e.target.value }))}
              >
                <option value="pharmacy">Pharmacy + Doctor Chamber</option>
                <option value="clinic">Medical Clinic</option>
                <option value="polyclinic">Multi-Specialty Polyclinic</option>
              </select>
            </div>
            <div className="cp-field">
              <label htmlFor="cl-phone">Phone / WhatsApp *</label>
              <input
                id="cl-phone"
                type="tel"
                placeholder="+91 9876543210"
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="cl-lic">Drug / Clinic License No</label>
              <input
                id="cl-lic"
                placeholder="e.g. WB-GHT-2026-045"
                value={form.license_no}
                onChange={(e) => setForm((p) => ({ ...p, license_no: e.target.value }))}
              />
            </div>
          </div>

          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor="cl-email">Clinic Login Email *</label>
              <input
                id="cl-email"
                type="email"
                placeholder="clinic@example.com"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="cl-pass">Login Password (min 8 chars) *</label>
              <input
                id="cl-pass"
                type="password"
                minLength={8}
                placeholder="Min 8 characters"
                value={form.password}
                onChange={(e) => setForm((p) => ({ ...p, password: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="cl-hours">Opening Hours</label>
              <input
                id="cl-hours"
                placeholder="08:30 AM - 09:30 PM"
                value={form.opening_hours}
                onChange={(e) => setForm((p) => ({ ...p, opening_hours: e.target.value }))}
              />
            </div>
          </div>

          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor="cl-addr">Full Address *</label>
              <input
                id="cl-addr"
                placeholder="Street, Landmark"
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="cl-city">City / Town</label>
              <input
                id="cl-city"
                placeholder="Ghatal"
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              />
            </div>
            <div className="cp-field">
              <label htmlFor="cl-pin">Pincode</label>
              <input
                id="cl-pin"
                placeholder="721212"
                value={form.pincode}
                onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value }))}
              />
            </div>
          </div>

          <LocationMapPicker
            latitude={form.latitude}
            longitude={form.longitude}
            onChange={(latitude, longitude) => setForm((p) => ({ ...p, latitude, longitude }))}
            height="210px"
            label={form.name || 'New Clinic Location'}
          />

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', paddingTop: '6px' }}>
            <button
              type="button"
              className="cp-btn cp-btn--secondary cp-btn--sm"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
            <button type="submit" className="cp-btn cp-btn--primary cp-btn--sm" disabled={saving}>
              <Plus size={15} aria-hidden="true" />
              <span>{saving ? 'Creating…' : 'Create Clinic & Login'}</span>
            </button>
          </div>
        </form>
      </FormModal>

      <div className="cp-toolbar-card">
        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">Search clinics</label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder="Search clinic name, city, phone, or login email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="cp-filter-pills" role="group" aria-label="Filter clinics by status">
          {['all', 'active', 'pending', 'suspended'].map((st) => (
            <button
              key={st}
              type="button"
              className={`cp-filter-pill ${statusFilter === st ? 'cp-filter-pill--active' : ''}`}
              aria-pressed={statusFilter === st}
              onClick={() => setStatusFilter(st)}
              style={{ textTransform: 'capitalize' }}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div tabIndex={0} role="region" aria-labelledby={tableCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">
            Registered clinics and pharmacies
          </caption>
          <thead>
            <tr>
              <th scope="col">Clinic / Pharmacy</th>
              <th scope="col">Login &amp; GPS</th>
              <th scope="col">Doctors &amp; Activity</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={5} className="cp-table__empty">Loading clinics…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} className="cp-table__empty">No clinics match your filter.</td></tr>
            ) : (
              filtered.map((c) => {
                const hasGps = Boolean(c.latitude && c.longitude);
                return (
                  <tr key={c.id}>
                    <td>
                      <strong>{c.name}</strong>{' '}
                      <span className="cp-badge cp-badge--info" style={{ textTransform: 'capitalize' }}>
                        {c.clinic_type}
                      </span>
                      <div className="cp-cell-sub">
                        {c.address}
                        {c.city ? `, ${c.city}` : ''}
                      </div>
                      <div className="cp-cell-sub cp-mono">
                        <Phone size={11} aria-hidden="true" /> {c.phone}
                      </div>
                    </td>
                    <td>
                      <div className="cp-mono" style={{ fontSize: '13px' }}>{c.owner_email}</div>
                      <span className={`cp-status-chip ${hasGps ? 'cp-status-chip--ok' : 'cp-status-chip--warn'}`} style={{ marginTop: '4px' }}>
                        <MapPin size={11} aria-hidden="true" /> {hasGps ? 'GPS Pinned' : 'No GPS'}
                      </span>
                    </td>
                    <td className="cp-mono" style={{ fontSize: '12.5px' }}>
                      <div>
                        <strong>{c.doctor_count}</strong> doctors · <strong>{c.booking_count}</strong> bookings · <strong>{c.rx_count}</strong> Rx
                      </div>
                      <div className="cp-cell-sub" style={{ color: 'var(--store)', fontWeight: 600 }}>
                        Paid online: ₹{Number(c.revenue || 0).toLocaleString('en-IN')}
                      </div>
                    </td>
                    <td>
                      <select
                        className="cp-select-control cp-select-control--compact"
                        value={c.status}
                        onChange={(e) => handleStatusChange(c.id, e.target.value)}
                        aria-label={`Status for ${c.name}`}
                      >
                        <option value="active">Active</option>
                        <option value="pending">Pending</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="cp-btn cp-btn--danger cp-btn--sm"
                        onClick={() => setDeleteTarget(c)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Clinic"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}" and its login account? Clinics with existing bookings cannot be deleted (suspend instead).`
            : ''
        }
        confirmLabel="Remove Clinic"
        isBusy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
