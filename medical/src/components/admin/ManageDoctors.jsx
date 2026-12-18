import React, { useState, useEffect, useCallback, useId } from 'react';
import { Trash2, Plus } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import ConfirmDialog from '../shared/ConfirmDialog';

export default function ManageDoctors() {
  useDocumentTitle('Manage Doctors');
  const toast = useToast();

  const [doctors, setDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    specialization: '',
    expertise: '',
  });

  const nameId = useId();
  const specId = useId();
  const expId = useId();
  const tableCaptionId = useId();

  const fetchDoctors = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await api.get('/api/doctors/all');
      setDoctors(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load doctors.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const expertiseArray = formData.expertise
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    if (expertiseArray.length === 0) {
      toast.error('Please enter at least one area of expertise.');
      return;
    }

    setIsSubmitting(true);
    try {
      await api.post('/api/doctors/add', {
        name: formData.name.trim(),
        specialization: formData.specialization.trim(),
        disease_expertise: expertiseArray,
      });
      toast.success(`Dr. ${formData.name.trim()} added successfully.`);
      setFormData({ name: '', specialization: '', expertise: '' });
      await fetchDoctors();
    } catch (err) {
      toast.error(err.message || 'Failed to add doctor.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await api.delete(`/api/doctors/${deleteTarget.id}`);
      setDoctors((prev) => prev.filter((doc) => doc.id !== deleteTarget.id));
      toast.success(`Dr. ${deleteTarget.name} deleted.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || 'Could not delete doctor.');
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
            Manage <span>Doctors</span>
          </h1>
          <p className="cp-page-subtitle">Add specialists and manage medical expertise profiles.</p>
        </div>
      </header>

      <section className="cp-card" aria-label="Add doctor form">
        <form className="cp-inline-form" onSubmit={handleSubmit}>
          <div className="cp-field">
            <label htmlFor={nameId}>Doctor Name</label>
            <input
              id={nameId}
              name="name"
              type="text"
              placeholder="e.g. Arijit Sen"
              value={formData.name}
              onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
              required
            />
          </div>

          <div className="cp-field">
            <label htmlFor={specId}>Specialization</label>
            <input
              id={specId}
              name="specialization"
              type="text"
              placeholder="e.g. Cardiology"
              value={formData.specialization}
              onChange={(e) => setFormData((prev) => ({ ...prev, specialization: e.target.value }))}
              required
            />
          </div>

          <div className="cp-field">
            <label htmlFor={expId}>Expertise (comma separated)</label>
            <input
              id={expId}
              name="expertise"
              type="text"
              placeholder="e.g. Heart Failure, ECG, Hypertension"
              value={formData.expertise}
              onChange={(e) => setFormData((prev) => ({ ...prev, expertise: e.target.value }))}
              required
            />
          </div>

          <button type="submit" className="cp-btn cp-btn--primary" disabled={isSubmitting}>
            <Plus size={18} aria-hidden="true" />
            <span>{isSubmitting ? 'Adding…' : 'Add Doctor'}</span>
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
            Registered Doctors
          </caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Specialization</th>
              <th scope="col">Expertise</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={4} className="cp-table__empty">
                  Loading doctors…
                </td>
              </tr>
            ) : doctors.length === 0 ? (
              <tr>
                <td colSpan={4} className="cp-table__empty">
                  No doctors registered yet.
                </td>
              </tr>
            ) : (
              doctors.map((doc) => (
                <tr key={doc.id}>
                  <td>
                    <strong>Dr. {doc.name}</strong>
                  </td>
                  <td>
                    <span className="cp-specialty-text">{doc.specialization}</span>
                  </td>
                  <td>
                    {Array.isArray(doc.disease_expertise) && doc.disease_expertise.length > 0 ? (
                      <div className="cp-tag-list">
                        {doc.disease_expertise.map((item) => (
                          <span key={item} className="cp-tag">
                            {item}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="cp-muted">—</span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="cp-btn cp-btn--danger cp-btn--sm"
                      onClick={() => setDeleteTarget(doc)}
                      aria-label={`Delete Dr. ${doc.name}`}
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
        title="Delete Doctor"
        message={
          deleteTarget
            ? `Are you sure you want to delete Dr. ${deleteTarget.name}? Doctors currently linked to a medical store must be unlinked first.`
            : ''
        }
        confirmLabel="Delete Doctor"
        isBusy={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
