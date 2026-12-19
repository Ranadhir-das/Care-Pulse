import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { Trash2, Plus, Pencil, Search, X, Store } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import ConfirmDialog from '../shared/ConfirmDialog';

const EMPTY_FORM = {
  name: '',
  qualification: 'MBBS',
  registration_no: '',
  specialization: '',
  experience_years: 5,
  expertise: '',
};

export default function ManageDoctors() {
  useDocumentTitle('Doctors Directory');
  const toast = useToast();

  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);

  const nameId = useId();
  const qualId = useId();
  const regId = useId();
  const specId = useId();
  const expYearsId = useId();
  const expId = useId();
  const searchId = useId();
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

  const filteredDoctors = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return doctors;
    return doctors.filter(
      (doc) =>
        (doc.name || '').toLowerCase().includes(q) ||
        (doc.specialization || '').toLowerCase().includes(q) ||
        (doc.qualification || '').toLowerCase().includes(q) ||
        (doc.disease_expertise || []).some((d) => d.toLowerCase().includes(q)) ||
        (doc.pharmacy_names || []).some((p) => p.toLowerCase().includes(q))
    );
  }, [doctors, search]);

  const openCreateForm = () => {
    setEditingId(null);
    setFormData(EMPTY_FORM);
    setShowForm(true);
  };

  const openEditForm = (doc) => {
    setEditingId(doc.id);
    setFormData({
      name: doc.name || '',
      qualification: doc.qualification || 'MBBS',
      registration_no: doc.registration_no || '',
      specialization: doc.specialization || '',
      experience_years: doc.experience_years ?? 5,
      expertise: Array.isArray(doc.disease_expertise) ? doc.disease_expertise.join(', ') : '',
    });
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData(EMPTY_FORM);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const expertiseArray = formData.expertise
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    if (expertiseArray.length === 0) {
      toast.error('Please enter at least one disease or symptom treated.');
      return;
    }

    setIsSubmitting(true);
    const payload = {
      name: formData.name.trim(),
      qualification: formData.qualification.trim(),
      registration_no: formData.registration_no.trim(),
      specialization: formData.specialization.trim(),
      experience_years: Number(formData.experience_years) || 0,
      disease_expertise: expertiseArray,
    };

    try {
      if (editingId) {
        await api.put(`/api/doctors/${editingId}`, payload);
        toast.success(`Dr. ${payload.name} updated.`);
      } else {
        await api.post('/api/doctors/add', payload);
        toast.success(`Dr. ${payload.name} added to directory.`);
      }
      closeForm();
      await fetchDoctors();
    } catch (err) {
      toast.error(err.message || 'Could not save doctor.');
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
            Doctors <span>Directory</span>
          </h1>
          <p className="cp-page-subtitle">
            Manage verified specialists, medical credentials, disease expertise, and pharmacy chambers.
          </p>
        </div>
        <button
          type="button"
          className={`cp-btn cp-btn--sm ${showForm ? 'cp-btn--secondary' : 'cp-btn--primary'}`}
          onClick={showForm ? closeForm : openCreateForm}
        >
          {showForm ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
          <span>{showForm ? 'Close Form' : 'Add Doctor'}</span>
        </button>
      </header>

      {showForm && (
        <section className="cp-card cp-drawer-form-card" aria-label="Doctor profile form">
          <div className="cp-card__header">
            <h2>{editingId ? 'Edit Doctor Profile' : 'Add New Specialist'}</h2>
          </div>
          <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '14px' }}>
            <div className="cp-inline-form">
              <div className="cp-field">
                <label htmlFor={nameId}>Doctor Name *</label>
                <input
                  id={nameId}
                  type="text"
                  placeholder="e.g. Arijit Sen"
                  value={formData.name}
                  onChange={(e) => setFormData((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>

              <div className="cp-field">
                <label htmlFor={qualId}>Qualification</label>
                <input
                  id={qualId}
                  type="text"
                  placeholder="e.g. MBBS, MD (Cardiology)"
                  value={formData.qualification}
                  onChange={(e) => setFormData((p) => ({ ...p, qualification: e.target.value }))}
                />
              </div>

              <div className="cp-field">
                <label htmlFor={specId}>Specialization *</label>
                <input
                  id={specId}
                  type="text"
                  placeholder="e.g. Cardiology"
                  value={formData.specialization}
                  onChange={(e) => setFormData((p) => ({ ...p, specialization: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div className="cp-inline-form">
              <div className="cp-field">
                <label htmlFor={regId}>Medical Reg. No</label>
                <input
                  id={regId}
                  type="text"
                  placeholder="e.g. WBMC-48219"
                  value={formData.registration_no}
                  onChange={(e) => setFormData((p) => ({ ...p, registration_no: e.target.value }))}
                />
              </div>

              <div className="cp-field">
                <label htmlFor={expYearsId}>Experience (Years)</label>
                <input
                  id={expYearsId}
                  type="number"
                  min="0"
                  max="70"
                  value={formData.experience_years}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, experience_years: e.target.value }))
                  }
                />
              </div>

              <div className="cp-field">
                <label htmlFor={expId}>Diseases / Symptoms Treated (comma separated) *</label>
                <input
                  id={expId}
                  type="text"
                  placeholder="e.g. Chest Pain, Hypertension, ECG"
                  value={formData.expertise}
                  onChange={(e) => setFormData((p) => ({ ...p, expertise: e.target.value }))}
                  required
                />
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button type="submit" className="cp-btn cp-btn--primary cp-btn--sm" disabled={isSubmitting}>
                <span>{isSubmitting ? 'Saving…' : editingId ? 'Update Doctor' : 'Save Doctor'}</span>
              </button>
              <button type="button" className="cp-btn cp-btn--secondary cp-btn--sm" onClick={closeForm}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="cp-toolbar-card">
        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">
            Search doctors
          </label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder="Search by doctor name, specialty, disease, or linked pharmacy…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <span className="cp-mono cp-muted" style={{ fontSize: '13px' }}>
          {filteredDoctors.length} of {doctors.length} specialists
        </span>
      </div>

      {error && (
        <div role="alert" className="cp-alert cp-alert--error">
          {error}
        </div>
      )}

      <div tabIndex={0} role="region" aria-labelledby={tableCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">
            Registered Doctors
          </caption>
          <thead>
            <tr>
              <th scope="col">Doctor &amp; Credentials</th>
              <th scope="col">Specialization</th>
              <th scope="col">Diseases Treated</th>
              <th scope="col">Linked Pharmacies</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  Loading doctors…
                </td>
              </tr>
            ) : filteredDoctors.length === 0 ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  {search ? 'No doctors match your search.' : 'No doctors registered yet.'}
                </td>
              </tr>
            ) : (
              filteredDoctors.map((doc) => (
                <tr key={doc.id}>
                  <td>
                    <strong>Dr. {doc.name}</strong>
                    <div className="cp-cell-sub">
                      {doc.qualification || 'MBBS'}
                      {doc.experience_years ? ` · ${doc.experience_years} yrs exp` : ''}
                      {doc.registration_no ? ` · Reg: ${doc.registration_no}` : ''}
                    </div>
                  </td>
                  <td>
                    <span className="cp-specialty-text">{doc.specialization}</span>
                  </td>
                  <td>
                    {Array.isArray(doc.disease_expertise) && doc.disease_expertise.length > 0 ? (
                      <div className="cp-tag-list">
                        {doc.disease_expertise.slice(0, 4).map((item) => (
                          <span key={item} className="cp-tag">
                            {item}
                          </span>
                        ))}
                        {doc.disease_expertise.length > 4 && (
                          <span className="cp-tag">+{doc.disease_expertise.length - 4}</span>
                        )}
                      </div>
                    ) : (
                      <span className="cp-muted">—</span>
                    )}
                  </td>
                  <td>
                    {doc.chamber_count > 0 ? (
                      <div className="cp-tag-list">
                        {(doc.pharmacy_names || []).map((name) => (
                          <span key={name} className="cp-badge cp-badge--info">
                            <Store size={11} aria-hidden="true" /> {name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="cp-muted">Not linked</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className="cp-btn cp-btn--secondary cp-btn--sm"
                        onClick={() => openEditForm(doc)}
                        aria-label={`Edit Dr. ${doc.name}`}
                      >
                        <Pencil size={13} aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        className="cp-btn cp-btn--danger cp-btn--sm"
                        onClick={() => setDeleteTarget(doc)}
                        aria-label={`Delete Dr. ${doc.name}`}
                      >
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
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
            ? `Are you sure you want to delete Dr. ${deleteTarget.name}? Doctors currently linked to a pharmacy must be unlinked first.`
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
