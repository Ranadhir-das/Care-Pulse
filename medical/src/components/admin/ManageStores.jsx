import React, { useState, useEffect, useCallback, useId } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import ConfirmDialog from '../shared/ConfirmDialog';

export default function ManageStores() {
  useDocumentTitle('Manage Medical Stores');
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
    contact_info: '',
    owner_id: '',
  });

  const storeNameId = useId();
  const addressId = useId();
  const contactId = useId();
  const ownerId = useId();
  const tableCaptionId = useId();

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [storesData, ownersData] = await Promise.all([
        api.get('/api/stores/admin'),
        api.get('/api/stores/owners'),
      ]);
      setStores(Array.isArray(storesData) ? storesData : []);
      setOwners(Array.isArray(ownersData) ? ownersData : []);
    } catch (err) {
      setError(err.message || 'Failed to load medical stores.');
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
        contact_info: formData.contact_info.trim(),
        owner_id: Number(formData.owner_id),
      });
      toast.success(`${formData.store_name.trim()} added successfully.`);
      setFormData({ store_name: '', address: '', contact_info: '', owner_id: '' });
      await fetchData();
    } catch (err) {
      toast.error(err.message || 'Failed to add medical store.');
    } finally {
      setIsSubmitting(false);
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
      toast.error(err.message || 'Could not delete medical store.');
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
            Manage <span>Medical Stores</span>
          </h1>
          <p className="cp-page-subtitle">Register partner pharmacies and assign store owners.</p>
        </div>
      </header>

      <section className="cp-card" aria-label="Add medical store form">
        <form className="cp-inline-form" onSubmit={handleSubmit}>
          <div className="cp-field">
            <label htmlFor={storeNameId}>Store Name</label>
            <input
              id={storeNameId}
              name="store_name"
              type="text"
              placeholder="e.g. Apollo Care Pharmacy"
              value={formData.store_name}
              onChange={(e) => setFormData((prev) => ({ ...prev, store_name: e.target.value }))}
              required
            />
          </div>

          <div className="cp-field">
            <label htmlFor={addressId}>Address</label>
            <input
              id={addressId}
              name="address"
              type="text"
              placeholder="Street, Town, District"
              value={formData.address}
              onChange={(e) => setFormData((prev) => ({ ...prev, address: e.target.value }))}
              required
            />
          </div>

          <div className="cp-field">
            <label htmlFor={contactId}>Contact Number</label>
            <input
              id={contactId}
              name="contact_info"
              type="tel"
              placeholder="+91 9876543210"
              value={formData.contact_info}
              onChange={(e) => setFormData((prev) => ({ ...prev, contact_info: e.target.value }))}
              required
            />
          </div>

          <div className="cp-field">
            <label htmlFor={ownerId}>Store Owner</label>
            <select
              id={ownerId}
              name="owner_id"
              value={formData.owner_id}
              onChange={(e) => setFormData((prev) => ({ ...prev, owner_id: e.target.value }))}
              required
            >
              <option value="">Select Store Owner (Email)</option>
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {owner.email}
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="cp-btn cp-btn--primary" disabled={isSubmitting}>
            <Plus size={18} aria-hidden="true" />
            <span>{isSubmitting ? 'Adding…' : 'Add Store'}</span>
          </button>
        </form>
      </section>

      {error && (
        <div role="alert" className="cp-alert cp-alert--error">
          {error}
        </div>
      )}

      <div
        tabIndex={0}
        role="region"
        aria-labelledby={tableCaptionId}
        className="cp-table-wrapper"
      >
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">
            Registered Medical Stores
          </caption>
          <thead>
            <tr>
              <th scope="col">Store Name</th>
              <th scope="col">Owner Email</th>
              <th scope="col">Address</th>
              <th scope="col">Contact</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  Loading medical stores…
                </td>
              </tr>
            ) : stores.length === 0 ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  No medical stores registered yet.
                </td>
              </tr>
            ) : (
              stores.map((store) => (
                <tr key={store.id}>
                  <td>
                    <strong>{store.store_name}</strong>
                  </td>
                  <td>{store.owner_email || <span className="cp-muted">Unassigned</span>}</td>
                  <td>{store.address}</td>
                  <td>{store.contact_info}</td>
                  <td>
                    <button
                      type="button"
                      className="cp-btn cp-btn--danger cp-btn--sm"
                      onClick={() => setDeleteTarget(store)}
                      aria-label={`Delete ${store.store_name}`}
                    >
                      <Trash2 size={15} aria-hidden="true" />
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
        title="Delete Medical Store"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.store_name}"? Stores with linked doctors must be unlinked first.`
            : ''
        }
        confirmLabel="Delete Store"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
