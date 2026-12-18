import React, { useState, useEffect, useCallback, useId } from 'react';
import { Search } from 'lucide-react';
import { api } from '../../api/client';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function PatientRecords() {
  useDocumentTitle('Patient Records');

  const [patients, setPatients] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const searchId = useId();
  const tableCaptionId = useId();

  const fetchPatients = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const data = await api.get('/api/auth/patients');
      setPatients(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'Failed to load patient records.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  const normalized = searchTerm.trim().toLowerCase();
  const filteredPatients = patients.filter((p) => {
    if (!normalized) return true;
    return (
      (p.name || '').toLowerCase().includes(normalized) ||
      (p.email || '').toLowerCase().includes(normalized) ||
      (p.phone || '').toLowerCase().includes(normalized)
    );
  });

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Patient <span>Records</span>
          </h1>
          <p className="cp-page-subtitle">
            Authenticated directory of registered CarePulse patients.
          </p>
        </div>
      </header>

      <search className="cp-search-inline">
        <label htmlFor={searchId} className="visually-hidden">
          Search patients by name, email, or phone
        </label>
        <Search size={18} className="cp-search-inline__icon" aria-hidden="true" />
        <input
          id={searchId}
          type="search"
          placeholder="Search by name, email, or phone…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </search>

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
            Registered Patient Records
          </caption>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Phone</th>
              <th scope="col">Gender</th>
              <th scope="col">Date of Birth</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  Loading patient records…
                </td>
              </tr>
            ) : filteredPatients.length === 0 ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  {searchTerm ? 'No matching patients found.' : 'No patients registered yet.'}
                </td>
              </tr>
            ) : (
              filteredPatients.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                  </td>
                  <td>{p.email}</td>
                  <td>{p.phone || 'N/A'}</td>
                  <td style={{ textTransform: 'capitalize' }}>{p.gender || 'N/A'}</td>
                  <td>{p.dob ? new Date(p.dob).toLocaleDateString('en-IN') : 'N/A'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
