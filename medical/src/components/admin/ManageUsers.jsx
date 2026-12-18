import React, { useState, useEffect, useCallback, useId } from 'react';
import { UserPlus } from 'lucide-react';
import { api } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

export default function ManageUsers() {
  useDocumentTitle('Users & Role Permissions');
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [newAccount, setNewAccount] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'pharmacy',
    store_name: '',
    address: '',
    city: '',
    pincode: '',
  });

  const tableCaptionId = useId();

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const qs = roleFilter ? `?role=${encodeURIComponent(roleFilter)}` : '';
      const data = await api.get(`/api/super-admin/users${qs}`);
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.message || 'Failed to load users.');
    } finally {
      setIsLoading(false);
    }
  }, [roleFilter, toast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateAccount = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const payload = {
        name: newAccount.name.trim(),
        email: newAccount.email.trim(),
        password: newAccount.password,
        phone: newAccount.phone.trim(),
        role: newAccount.role,
        ...(newAccount.role === 'pharmacy' && newAccount.store_name.trim()
          ? {
              store_name: newAccount.store_name.trim(),
              address: newAccount.address.trim(),
              city: newAccount.city.trim(),
              pincode: newAccount.pincode.trim(),
              contact_info: newAccount.phone.trim(),
            }
          : {}),
      };
      const res = await api.post('/api/super-admin/users', payload);
      toast.success(res.message || 'Account created.');
      setNewAccount({
        name: '',
        email: '',
        password: '',
        phone: '',
        role: 'pharmacy',
        store_name: '',
        address: '',
        city: '',
        pincode: '',
      });
      await loadUsers();
    } catch (err) {
      toast.error(err.message || 'Failed to create account.');
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    try {
      await api.patch(`/api/super-admin/users/${userId}`, { role: nextRole });
      toast.success('Role updated.');
      loadUsers();
    } catch (err) {
      toast.error(err.message || 'Could not update role.');
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await api.patch(`/api/super-admin/users/${u.id}`, { is_active: !u.is_active });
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
            Users &amp; <span>Role Permissions</span>
          </h1>
          <p className="cp-page-subtitle">
            Create Pharmacy or Super Admin accounts, assign permissions, and manage user status.
          </p>
        </div>
      </header>

      {/* Create Pharmacy / Staff Account */}
      <section className="cp-card">
        <h2 style={{ fontSize: '16px', marginBottom: '14px' }}>Create New Account</h2>
        <form onSubmit={handleCreateAccount} style={{ display: 'grid', gap: '14px' }}>
          <div className="cp-inline-form">
            <div className="cp-field">
              <label htmlFor="ua-role">Account Role</label>
              <select
                id="ua-role"
                value={newAccount.role}
                onChange={(e) => setNewAccount((p) => ({ ...p, role: e.target.value }))}
              >
                <option value="pharmacy">Pharmacy Owner</option>
                <option value="super_admin">Super Admin</option>
                <option value="user">Patient (User)</option>
              </select>
            </div>
            <div className="cp-field">
              <label htmlFor="ua-name">Full Name *</label>
              <input
                id="ua-name"
                value={newAccount.name}
                onChange={(e) => setNewAccount((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="ua-email">Email *</label>
              <input
                id="ua-email"
                type="email"
                value={newAccount.email}
                onChange={(e) => setNewAccount((p) => ({ ...p, email: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="ua-pass">Temporary Password (min 8 chars) *</label>
              <input
                id="ua-pass"
                type="password"
                minLength={8}
                value={newAccount.password}
                onChange={(e) => setNewAccount((p) => ({ ...p, password: e.target.value }))}
                required
              />
            </div>
            <div className="cp-field">
              <label htmlFor="ua-phone">Phone *</label>
              <input
                id="ua-phone"
                type="tel"
                value={newAccount.phone}
                onChange={(e) => setNewAccount((p) => ({ ...p, phone: e.target.value }))}
                required
              />
            </div>
          </div>

          {newAccount.role === 'pharmacy' && (
            <div className="cp-inline-form">
              <div className="cp-field">
                <label htmlFor="ua-store">Initial Pharmacy Name</label>
                <input
                  id="ua-store"
                  placeholder="e.g. MedPlus Ghatal"
                  value={newAccount.store_name}
                  onChange={(e) => setNewAccount((p) => ({ ...p, store_name: e.target.value }))}
                />
              </div>
              <div className="cp-field">
                <label htmlFor="ua-addr">Pharmacy Address</label>
                <input
                  id="ua-addr"
                  placeholder="Main Road, Ghatal"
                  value={newAccount.address}
                  onChange={(e) => setNewAccount((p) => ({ ...p, address: e.target.value }))}
                />
              </div>
              <div className="cp-field">
                <label htmlFor="ua-city">City</label>
                <input
                  id="ua-city"
                  placeholder="Ghatal"
                  value={newAccount.city}
                  onChange={(e) => setNewAccount((p) => ({ ...p, city: e.target.value }))}
                />
              </div>
              <div className="cp-field">
                <label htmlFor="ua-pin">Pincode</label>
                <input
                  id="ua-pin"
                  placeholder="721212"
                  value={newAccount.pincode}
                  onChange={(e) => setNewAccount((p) => ({ ...p, pincode: e.target.value }))}
                />
              </div>
            </div>
          )}

          <div>
            <button type="submit" className="cp-btn cp-btn--primary" disabled={creating}>
              <UserPlus size={16} aria-hidden="true" />
              <span>{creating ? 'Creating…' : 'Create Account'}</span>
            </button>
          </div>
        </form>
      </section>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {[
          { val: '', label: 'All roles' },
          { val: 'super_admin', label: 'Super Admins' },
          { val: 'pharmacy', label: 'Pharmacies' },
          { val: 'user', label: 'Patients' },
        ].map((f) => (
          <button
            key={f.label}
            type="button"
            className="cp-chip"
            aria-pressed={roleFilter === f.val}
            onClick={() => setRoleFilter(f.val)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div tabIndex={0} role="region" aria-labelledby={tableCaptionId} className="cp-table-wrapper">
        <table className="cp-table">
          <caption id={tableCaptionId} className="visually-hidden">
            All platform user accounts
          </caption>
          <thead>
            <tr>
              <th scope="col">User</th>
              <th scope="col">Phone</th>
              <th scope="col">Linked Pharmacy</th>
              <th scope="col">Role</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="cp-table__empty">
                  Loading accounts…
                </td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name}</strong>
                    <div className="cp-cell-sub">{u.email}</div>
                  </td>
                  <td className="cp-mono">{u.phone || '—'}</td>
                  <td>{u.pharmacy_name || <span className="cp-muted">—</span>}</td>
                  <td>
                    <select
                      className="cp-select-control"
                      style={{ minBlockSize: '34px', padding: '4px 8px', fontSize: '13px' }}
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      aria-label={`Change role for ${u.name}`}
                    >
                      <option value="user">Patient (user)</option>
                      <option value="pharmacy">Pharmacy</option>
                      <option value="super_admin">Super Admin</option>
                    </select>
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`cp-btn cp-btn--sm ${
                        u.is_active ? 'cp-btn--secondary' : 'cp-btn--danger'
                      }`}
                      onClick={() => handleToggleActive(u)}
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
