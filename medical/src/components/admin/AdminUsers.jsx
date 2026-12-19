import React, { useState, useEffect, useCallback, useMemo, useId } from 'react';
import { Search } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const ROLE_BADGE = {
  admin: 'info',
  clinic: 'success',
  patient: 'warning',
};

export default function AdminUsers() {
  useDocumentTitle('Users Directory');
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const searchId = useId();
  const captionId = useId();

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.get('/api/admin/users');
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.message || 'Failed to load users.');
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const counts = useMemo(
    () => ({
      all: users.length,
      admin: users.filter((u) => u.role === 'admin').length,
      clinic: users.filter((u) => u.role === 'clinic').length,
      patient: users.filter((u) => u.role === 'patient').length,
    }),
    [users]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.clinic_name || '').toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, search]);

  const toggleActive = async (u) => {
    try {
      await api.patch(`/api/admin/users/${u.id}`, { is_active: !u.is_active });
      toast.info(`${u.name} ${u.is_active ? 'suspended' : 'reactivated'}.`);
      loadUsers();
    } catch (err) {
      toast.error(err.message || 'Could not update account status.');
    }
  };

  return (
    <div className="cp-portal-page">
      <header className="cp-page-header">
        <div>
          <h1>
            Users <span>Directory</span>
          </h1>
          <p className="cp-page-subtitle">
            Clean view of all Admin, Clinic, and Patient accounts. Add new clinics directly from Clinics &amp; Pharmacies.
          </p>
        </div>
      </header>

      <div className="cp-toolbar-card">
        <div className="cp-search-inline cp-toolbar-search">
          <label htmlFor={searchId} className="visually-hidden">Search users</label>
          <Search size={16} className="cp-search-inline__icon" aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            placeholder="Search by name, email, phone, or linked clinic…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="cp-filter-pills" role="group" aria-label="Filter users by role">
          {[
            { id: 'all', label: `All (${counts.all})` },
            { id: 'admin', label: `Admin (${counts.admin})` },
            { id: 'clinic', label: `Clinics (${counts.clinic})` },
            { id: 'patient', label: `Patients (${counts.patient})` },
          ].map((r) => (
            <button
              key={r.id}
              type="button"
              className={`cp-filter-pill ${roleFilter === r.id ? 'cp-filter-pill--active' : ''}`}
              aria-pressed={roleFilter === r.id}
              onClick={() => setRoleFilter(r.id)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div tabIndex={0} role="region" aria-labelledby={captionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={captionId} className="visually-hidden">Registered accounts</caption>
          <thead>
            <tr>
              <th scope="col">Account</th>
              <th scope="col">Role</th>
              <th scope="col">Phone</th>
              <th scope="col">Clinic / Activity</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr><td colSpan={5} className="cp-table__empty">Loading accounts…</td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan={5} className="cp-table__empty">No matching accounts.</td></tr>
            ) : (
              filtered.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    <div className="cp-cell-sub">{u.email}</div>
                  </td>
                  <td>
                    <span className={`cp-badge cp-badge--${ROLE_BADGE[u.role] || 'info'}`} style={{ textTransform: 'capitalize' }}>
                      {u.role}
                    </span>
                  </td>
                  <td className="cp-mono">{u.phone || '—'}</td>
                  <td>
                    {u.role === 'clinic' ? (
                      <strong>{u.clinic_name || 'Unlinked'}</strong>
                    ) : u.role === 'patient' ? (
                      <span className="cp-mono" style={{ fontSize: '13px' }}>
                        {u.booking_count} visits · {u.rx_count} Rx
                        {u.blood_group ? ` · ${u.blood_group}` : ''}
                      </span>
                    ) : (
                      <span className="cp-muted">Full Platform Access</span>
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`cp-btn cp-btn--sm ${u.is_active ? 'cp-btn--secondary' : 'cp-btn--danger'}`}
                      onClick={() => toggleActive(u)}
                    >
                      {u.is_active ? 'Active' : 'Suspended'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
