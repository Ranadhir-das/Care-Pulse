import React, { useState, useEffect, useCallback, useId } from 'react';
import { Link2, Unlink } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import ConfirmDialog from '../shared/ConfirmDialog';

export default function LinkDoctor() {
  useDocumentTitle('Link Doctor to Store');
  const toast = useToast();

  const [doctors, setDoctors] = useState([]);
  const [stores, setStores] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [unlinkTarget, setUnlinkTarget] = useState(null);
  const [isUnlinking, setIsUnlinking] = useState(false);

  const [formData, setFormData] = useState({
    doctor_id: '',
    store_id: '',
    consultation_fee: '',
    available_days: '',
  });

  const doctorId = useId();
  const storeId = useId();
  const feeId = useId();
  const daysId = useId();
  const tableCaptionId = useId();

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const [docData, storeData, assignData] = await Promise.all([
        api.get('/api/doctors/all'),
        api.get('/api/stores/admin'),
        api.get('/api/store-doctors'),
      ]);
      setDoctors(Array.isArray(docData) ? docData : []);
      setStores(Array.isArray(storeData) ? storeData : []);
      setAssignments(Array.isArray(assignData) ? assignData : []);
    } catch (err) {
      setError(err.message || 'Failed to load doctor-store assignments.');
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
      await api.post('/api/store-doctors/link', {
        doctor_id: Number(formData.doctor_id),
        store_id: Number(formData.store_id),
        consultation_fee: Number(formData.consultation_fee),
        available_days: formData.available_days.trim(),
      });
      toast.success('Doctor linked to store successfully.');
      setFormData({ doctor_id: '', store_id: '', consultation_fee: '', available_days: '' });
      await fetchData();
    } catch (err) {
      toast.error(err.message || 'Failed to link doctor to store.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmUnlink = async () => {
    if (!unlinkTarget) return;
    setIsUnlinking(true);
    try {
      await api.delete(`/api/store-doctors/${unlinkTarget.id}`);
      setAssignments((prev) => prev.filter((item) => item.id !== unlinkTarget.id));
      toast.success('Doctor unlinked from store.');
      setUnlinkTarget(null);
    } catch (err) {
      toast.error(err.message || 'Failed to unlink assignment.');
      setUnlinkTarget(null);
    } finally {
      setIsUnlinking(false);
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Link <span>Doctor to Store</span>
          </h1>
          <p className="cp-page-subtitle">
            Assign visiting schedules and consultation fees for each partner store.
          </p>
        </div>
      </header>

      <section className="cp-card" aria-label="Assign doctor to store">
        <form onSubmit={handleSubmit} className="cp-inline-form">
          <div className="cp-field">
            <label htmlFor={doctorId}>Doctor</label>
            <select
              id={doctorId}
              name="doctor_id"
              value={formData.doctor_id}
              onChange={(e) => setFormData((prev) => ({ ...prev, doctor_id: e.target.value }))}
              required
            >
              <option value="">Select Doctor</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  Dr. {d.name} ({d.specialization})
                </option>
              ))}
            </select>
          </div>

          <div className="cp-field">
            <label htmlFor={storeId}>Medical Store</label>
            <select
              id={storeId}
              name="store_id"
              value={formData.store_id}
              onChange={(e) => setFormData((prev) => ({ ...prev, store_id: e.target.value }))}
              required
            >
              <option value="">Select Store</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.store_name}
                </option>
              ))}
            </select>
          </div>

          <div className="cp-field">
            <label htmlFor={feeId}>Fee (₹)</label>
            <input
              id={feeId}
              name="consultation_fee"
              type="number"
              min="0"
              step="1"
              placeholder="e.g. 500"
              value={formData.consultation_fee}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, consultation_fee: e.target.value }))
              }
              required
            />
          </div>

          <div className="cp-field">
            <label htmlFor={daysId}>Visiting Days</label>
            <input
              id={daysId}
              name="available_days"
              type="text"
              placeholder="e.g. Mon, Wed, Fri"
              value={formData.available_days}
              onChange={(e) => setFormData((prev) => ({ ...prev, available_days: e.target.value }))}
              required
            />
          </div>

          <button type="submit" className="cp-btn cp-btn--primary" disabled={isSubmitting}>
            <Link2 size={18} aria-hidden="true" />
            <span>{isSubmitting ? 'Assigning…' : 'Assign'}</span>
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
            Current Doctor and Store Assignments
          </caption>
          <thead>
            <tr>
              <th scope="col">Doctor</th>
              <th scope="col">Store Location</th>
              <th scope="col">Fee</th>
              <th scope="col">Schedule</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  Loading assignments…
                </td>
              </tr>
            ) : assignments.length === 0 ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  No doctors are currently linked to stores.
                </td>
              </tr>
            ) : (
              assignments.map((asgn) => (
                <tr key={asgn.id}>
                  <td>
                    <strong>Dr. {asgn.doctor_name}</strong>
                    <div className="cp-cell-sub">{asgn.specialization}</div>
                  </td>
                  <td>{asgn.store_name}</td>
                  <td className="cp-fee-text">
                    ₹{Number(asgn.consultation_fee || 0).toLocaleString('en-IN')}
                  </td>
                  <td>
                    <span className="cp-badge cp-badge--info">{asgn.available_days}</span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="cp-btn cp-btn--danger cp-btn--sm"
                      onClick={() => setUnlinkTarget(asgn)}
                      aria-label={`Unlink Dr. ${asgn.doctor_name} from ${asgn.store_name}`}
                    >
                      <Unlink size={15} aria-hidden="true" />
                      <span>Unlink</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(unlinkTarget)}
        title="Unlink Doctor"
        message={
          unlinkTarget
            ? `Remove Dr. ${unlinkTarget.doctor_name} from ${unlinkTarget.store_name}?`
            : ''
        }
        confirmLabel="Unlink"
        isBusy={isUnlinking}
        onConfirm={confirmUnlink}
        onCancel={() => setUnlinkTarget(null)}
      />
    </div>
  );
}
