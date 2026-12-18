import React, { useState, useId } from 'react';
import { Plus, Trash2, Info } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const INITIAL_MEDICINES = [
  { id: 1, name: 'Paracetamol 500mg', category: 'Analgesic', stock: 150, expiry: '2027-05-12', price: 45 },
  { id: 2, name: 'Amoxicillin 500mg', category: 'Antibiotic', stock: 12, expiry: '2027-02-20', price: 120 },
  { id: 3, name: 'Insulin Glargine Pen', category: 'Hormone', stock: 0, expiry: '2027-11-01', price: 540 },
];

const getStatus = (stock) => {
  if (stock <= 0) return { label: 'Out of Stock', tone: 'danger' };
  if (stock <= 20) return { label: 'Low Stock', tone: 'warning' };
  return { label: 'In Stock', tone: 'success' };
};

export default function Inventory() {
  useDocumentTitle('Medicine Inventory');
  const toast = useToast();

  const [medicines, setMedicines] = useState(INITIAL_MEDICINES);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    category: '',
    stock: '',
    price: '',
    expiry: '',
  });

  const tableCaptionId = useId();
  const medNameId = useId();
  const catId = useId();
  const stockId = useId();
  const priceId = useId();
  const expiryId = useId();

  const handleAdd = (e) => {
    e.preventDefault();
    const newMed = {
      id: Date.now(),
      name: formData.name.trim(),
      category: formData.category.trim(),
      stock: Math.max(0, Number(formData.stock)),
      price: Math.max(0, Number(formData.price)),
      expiry: formData.expiry,
    };
    setMedicines((prev) => [newMed, ...prev]);
    setFormData({ name: '', category: '', stock: '', price: '', expiry: '' });
    setShowAddForm(false);
    toast.success(`${newMed.name} added to preview inventory.`);
  };

  const handleDelete = (med) => {
    setMedicines((prev) => prev.filter((item) => item.id !== med.id));
    toast.info(`${med.name} removed from preview inventory.`);
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Medicine <span className="cp-accent-store">Inventory</span>
          </h1>
          <p className="cp-page-subtitle">Track stock levels, pricing, and expiry dates.</p>
        </div>
        <button
          type="button"
          className="cp-btn cp-btn--store"
          onClick={() => setShowAddForm((prev) => !prev)}
        >
          <Plus size={18} aria-hidden="true" />
          <span>{showAddForm ? 'Close Form' : 'Add Medicine'}</span>
        </button>
      </header>

      <div className="cp-alert cp-alert--info" role="status">
        <Info size={18} aria-hidden="true" />
        <span>
          Preview mode: inventory changes are kept in local session state until the store database
          API is added in the feature update phase.
        </span>
      </div>

      {showAddForm && (
        <section className="cp-card" aria-label="Add medicine">
          <form className="cp-inline-form" onSubmit={handleAdd}>
            <div className="cp-field">
              <label htmlFor={medNameId}>Medicine Name</label>
              <input
                id={medNameId}
                type="text"
                placeholder="e.g. Cetirizine 10mg"
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor={catId}>Category</label>
              <input
                id={catId}
                type="text"
                placeholder="e.g. Antihistamine"
                value={formData.category}
                onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor={stockId}>Stock Qty</label>
              <input
                id={stockId}
                type="number"
                min="0"
                placeholder="50"
                value={formData.stock}
                onChange={(e) => setFormData((prev) => ({ ...prev, stock: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor={priceId}>Price (₹)</label>
              <input
                id={priceId}
                type="number"
                min="0"
                step="0.5"
                placeholder="60"
                value={formData.price}
                onChange={(e) => setFormData((prev) => ({ ...prev, price: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor={expiryId}>Expiry Date</label>
              <input
                id={expiryId}
                type="date"
                value={formData.expiry}
                onChange={(e) => setFormData((prev) => ({ ...prev, expiry: e.target.value }))}
                required
              />
            </div>
            <button type="submit" className="cp-btn cp-btn--store">
              Save Medicine
            </button>
          </form>
        </section>
      )}

      <div
        tabIndex={0}
        role="region"
        aria-labelledby={tableCaptionId}
        className="cp-table-wrapper"
      >
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">
            Medicine Inventory List
          </caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Category</th>
              <th scope="col">Stock Qty</th>
              <th scope="col">Price</th>
              <th scope="col">Expiry Date</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {medicines.length === 0 ? (
              <tr>
                <td colSpan={7} className="cp-table__empty">
                  No medicines in inventory.
                </td>
              </tr>
            ) : (
              medicines.map((med) => {
                const status = getStatus(med.stock);
                return (
                  <tr key={med.id}>
                    <td>
                      <strong>{med.name}</strong>
                    </td>
                    <td>{med.category}</td>
                    <td>{med.stock}</td>
                    <td className="cp-fee-text">₹{Number(med.price).toLocaleString('en-IN')}</td>
                    <td>{med.expiry}</td>
                    <td>
                      <span className={`cp-badge cp-badge--${status.tone}`}>{status.label}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="cp-btn cp-btn--danger cp-btn--sm"
                        onClick={() => handleDelete(med)}
                        aria-label={`Delete ${med.name}`}
                      >
                        <Trash2 size={15} aria-hidden="true" />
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
    </div>
  );
}
