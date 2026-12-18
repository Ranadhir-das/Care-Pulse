import React, { useState, useEffect, useCallback, useId } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import ConfirmDialog from '../shared/ConfirmDialog';

export default function ManageStores() {
  useDocumentTitle('Manage Pharmacies');
  const toast = useToast();

  const [stores, setStores] = useState([]);
  const [owners, setOwners] = useState([]);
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
      toast.success(`Pharmacy status updated to ${approval_status}.`);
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
            Manage <span>Partner Pharmacies</span>
          </h1>
          <p className="cp-page-subtitle">
            Approve, suspend, or add partner pharmacies and inspect their doctors and bookings.
          </p>
        </div>
      </header>

      <section className="cp-card" aria-label="Add pharmacy form">
        <form className="cp-inline-form" onSubmit={handleSubmit}>
          <div className="cp-field">
            <label htmlFor={storeNameId}>Pharmacy Name</label>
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
            <label htmlFor={addressId}>Address</label>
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
            <label htmlFor={contactId}>Contact Number</label>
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
            <label htmlFor={ownerId}>Pharmacy Owner Account</label>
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
            <Plus size={18} aria-hidden="true" />
            <span>{isSubmitting ? 'Adding…' : 'Add Pharmacy'}</span>
          </button>
        </form>
      </section>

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
              <th scope="col">Pharmacy</th>
              <th scope="col">Owner Email</th>
              <th scope="col">Stats</th>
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
            ) : stores.length === 0 ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  No pharmacies registered yet.
                </td>
              </tr>
            ) : (
              stores.map((store) => (
                <tr key={store.id}>
                  <td>
                    <strong>{store.store_name}</strong>
                    <div className="cp-cell-sub">
                      {store.address} {store.city ? `· ${store.city}` : ''}
                    </div>
                  </td>
                  <td>{store.owner_email || <span className="cp-muted">Unassigned</span>}</td>
                  <td className="cp-mono" style={{ fontSize: '12.5px' }}>
                    {store.doctor_count ?? 0} doctors · {store.booking_count ?? 0} bookings
                  </td>
                  <td>
                    <select
                      className="cp-select-control"
                      style={{ minBlockSize: '34px', padding: '4px 8px', fontSize: '13px' }}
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
              ))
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
