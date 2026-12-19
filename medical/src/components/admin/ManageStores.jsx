import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { Trash2, Plus, Search, MapPin, Phone, X } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import ConfirmDialog from '../shared/ConfirmDialog';

export default function ManageStores() {
  useDocumentTitle('Partner Pharmacies');
  const toast = useToast();

  const [stores, setStores] = useState([]);
  const [owners, setOwners] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [formData, setFormData] = useState({
    store_name: '',
    address: '',
    city: '',
    contact_info: '',
    owner_id: '',
  });

  const storeNameId = useId();
  const addressId = useId();
  const cityId = useId();
  const contactId = useId();
  const ownerId = useId();
  const searchId = useId();
  const tableCaptionId = useId();

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [storesData, ownersData] = await Promise.all([
        api.get('/api/super-admin/pharmacies'),
        api.get('/api/stores/owners'),
      ]);
      setStores(Array.isArray(storesData) ? storesData : []);
      setOwners(Array.isArray(ownersData) ? ownersData : []);
    } catch (err) {
      setError(err.message || 'Failed to load pharmacies.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const counts = useMemo(
    () => ({
      all: stores.length,
      approved: stores.filter((s) => (s.approval_status || 'approved') === 'approved').length,
      pending: stores.filter((s) => s.approval_status === 'pending').length,
      suspended: stores.filter((s) => s.approval_status === 'suspended').length,
    }),
    [stores]
  );

  const filteredStores = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stores.filter((s) => {
      const st = s.approval_status || 'approved';
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        (s.store_name || '').toLowerCase().includes(q) ||
        (s.address || '').toLowerCase().includes(q) ||
        (s.city || '').toLowerCase().includes(q) ||
        (s.owner_email || '').toLowerCase().includes(q) ||
        (s.contact_info || '').toLowerCase().includes(q)
      );
    });
  }, [stores, search, statusFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await api.post('/api/stores/add', {
        store_name: formData.store_name.trim(),
        address: formData.address.trim(),
        city: formData.city.trim(),
        contact_info: formData.contact_info.trim(),
        owner_id: Number(formData.owner_id),
      });
      toast.success(`${formData.store_name.trim()} added successfully.`);
      setFormData({ store_name: '', address: '', city: '', contact_info: '', owner_id: '' });
      setShowForm(false);
      await fetchData();
    } catch (err) {
      toast.error(err.message || 'Failed to add pharmacy.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApprovalChange = async (storeId, approval_status) => {
    try {
      await api.patch(`/api/super-admin/pharmacies/${storeId}/approval`, { approval_status });
      toast.success(`Pharmacy marked ${approval_status}.`);
      fetchData();
    } catch (err) {
      toast.error(err.message || 'Could not update approval status.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/api/stores/${deleteTarget.id}`);
      setStores((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      toast.success(`${deleteTarget.store_name} deleted.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete pharmacy.');
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Partner <span>Pharmacies</span>
          </h1>
          <p className="cp-page-subtitle">
            Approve partner pharmacies, verify GPS setup, and track chamber activity and revenue.
          </p>
        </div>
        <button
          type="button"
          className={`cp-btn cp-btn--sm ${showForm ? 'cp-btn--secondary' : 'cp-btn--primary'}`}
          onClick={() => setShowForm((v) => !v)}
        >
          {showForm ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
          <span>{showForm ? 'Close Form' : 'Add Pharmacy'}</span>
        </button>
      </header>

      {showForm && (
        <section className="cp-card cp-drawer-form-card" aria-label="Add pharmacy form">
          <div className="cp-card__header">
            <h2>Register New Partner Pharmacy</h2>
          </div>
          <form className="cp-inline-form" onSubmit={handleSubmit}>
            <div className="cp-field">
              <label htmlFor={storeNameId}>Pharmacy Name *</label>
              <input
                id={storeNameId}
                type="text"
                placeholder="e.g. Apollo Care Pharmacy"
                value={formData.store_name}
                onChange={(e) => setFormData((p) => ({ ...p, store_name: e.target.value }))}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor={addressId}>Address *</label>
              <input
                id={addressId}
                type="text"
                placeholder="Street, Landmark"
                value={formData.address}
                onChange={(e) => setFormData((p) => ({ ...p, address: e.target.value }))}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor={cityId}>City / Town</label>
              <input
                id={cityId}
                type="text"
                placeholder="Ghatal"
                value={formData.city}
                onChange={(e) => setFormData((p) => ({ ...p, city: e.target.value }))}
              />
            </div>

            <div className="cp-field">
              <label htmlFor={contactId}>Contact Number *</label>
              <input
                id={contactId}
                type="tel"
                placeholder="+91 9876543210"
                value={formData.contact_info}
                onChange={(e) => setFormData((p) => ({ ...p, contact_info: e.target.value }))}
                required
              />
            </div>

            <div className="cp-field">
              <label htmlFor={ownerId}>Pharmacy Owner Account *</label>
              <select
                id={ownerId}
                value={formData.owner_id}
                onChange={(e) => setFormData((p) => ({ ...p, owner_id: e.target.value }))}
                required
              >
                <option value="">Select Pharmacy Account</option>
                {owners.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.email}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="cp-btn cp-btn--primary" disabled={isSubmitting}>
              <Plus size={16} aria-hidden="true" />
              <span>{isSubmitting ? 'Saving…' : 'Save Pharmacy'}</span>
            </button>
          </form>
        </section>
      )}

      {/* Search & Status Filter Toolbar */}
      <div className="cp-toolbar-card">
        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">
            Search pharmacies
          </label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder="Search pharmacy name, city, phone, or owner email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="cp-filter-pills" role="group" aria-label="Filter pharmacies by approval">
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'approved', label: `Approved (${counts.approved})` },
            { id: 'pending', label: `Pending (${counts.pending})` },
            { id: 'suspended', label: `Suspended (${counts.suspended})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`cp-filter-pill ${statusFilter === tab.id ? 'cp-filter-pill--active' : ''}`}
              aria-pressed={statusFilter === tab.id}
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="cp-alert cp-alert--error">
          {error}
        </div>
      )}

      <div tabIndex={0} role="region" aria-labelledby={tableCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">
            Registered Partner Pharmacies
          </caption>
          <thead>
            <tr>
              <th scope="col">Pharmacy &amp; Contact</th>
              <th scope="col">Owner &amp; GPS</th>
              <th scope="col">Activity &amp; Revenue</th>
              <th scope="col">Approval</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  Loading pharmacies…
                </td>
              </tr>
            ) : filteredStores.length === 0 ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  {search || statusFilter !== 'all'
                    ? 'No pharmacies match your filter.'
                    : 'No pharmacies registered yet.'}
                </td>
              </tr>
            ) : (
              filteredStores.map((store) => {
                const hasGps = Boolean(store.latitude && store.longitude);
                return (
                  <tr key={store.id}>
                    <td>
                      <strong>{store.store_name}</strong>
                      <div className="cp-cell-sub">
                        {store.address}
                        {store.city ? `, ${store.city}` : ''}
                      </div>
                      {store.contact_info && (
                        <div className="cp-cell-sub cp-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
                          <Phone size={11} aria-hidden="true" />
                          {store.contact_info}
                          {store.license_no ? ` · Lic: ${store.license_no}` : ''}
                        </div>
                      )}
                    </td>
                    <td>
                      <div>{store.owner_email || <span className="cp-muted">Unassigned</span>}</div>
                      <span
                        className={`cp-status-chip ${hasGps ? 'cp-status-chip--ok' : 'cp-status-chip--warn'}`}
                        style={{ marginTop: '4px' }}
                      >
                        <MapPin size={11} aria-hidden="true" />
                        <span>{hasGps ? 'GPS Pinned' : 'No GPS'}</span>
                      </span>
                    </td>
                    <td className="cp-mono" style={{ fontSize: '12.5px' }}>
                      <div>
                        <strong>{store.doctor_count ?? 0}</strong> doctors ·{' '}
                        <strong>{store.booking_count ?? 0}</strong> bookings ·{' '}
                        <strong>{store.rx_count ?? 0}</strong> Rx
                      </div>
                      <div className="cp-cell-sub" style={{ color: 'var(--store)', fontWeight: 600 }}>
                        Online fees: ₹{Number(store.revenue || 0).toLocaleString('en-IN')}
                      </div>
                    </td>
                    <td>
                      <select
                        className="cp-select-control cp-select-control--compact"
                        value={store.approval_status || 'approved'}
                        onChange={(e) => handleApprovalChange(store.id, e.target.value)}
                        aria-label={`Approval status for ${store.store_name}`}
                      >
                        <option value="approved">Approved</option>
                        <option value="pending">Pending</option>
                        <option value="suspended">Suspended</option>
                      </select>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="cp-btn cp-btn--danger cp-btn--sm"
                        onClick={() => setDeleteTarget(store)}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                        <span>Delete</span>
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
        title="Delete Pharmacy"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.store_name}"? Pharmacies with linked doctors or bookings cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Pharmacy"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
